"""Async batch release scheduler: holds ICC replies/status changes and releases them in jittered groups."""
import asyncio
import random
import time

from core import db, STATE, now, round_down

_lock = asyncio.Lock()


def schedule_next():
    s = STATE["settings"]
    STATE["next_release_at"] = time.time() + random.uniform(s["jitter_min"], s["jitter_max"])


async def _release_item(item, released_at):
    case = await db.cases.find_one({"case_id": item["case_id"]}, {"_id": 0, "stage_status": 1})
    if not case:
        return
    if item["kind"] == "message":
        updated = await db.cases.find_one_and_update(
            {"case_id": item["case_id"]}, {"$inc": {"msg_seq": 1}}, return_document=True, projection={"msg_seq": 1}
        )
        await db.messages.insert_one({
            "id": item["id"], "case_id": item["case_id"], "seq": updated["msg_seq"], "sender": "icc",
            "iv": item["payload"]["iv"], "ct": item["payload"]["ct"], "released_at": released_at,
        })
        if case["stage_status"] != "Closed":
            await db.cases.update_one({"case_id": item["case_id"]}, {"$set": {"external_status": "Update Available"}})
    elif item["kind"] == "status":
        status = item["payload"]["status"]
        update = {"stage_status": status, "external_status": status}
        update["closed_at"] = round_down(now(), 60).isoformat() if status == "Closed" else None
        await db.cases.update_one({"case_id": item["case_id"]}, {"$set": update})


async def flush(trigger: str) -> int:
    async with _lock:
        items = await db.batch_queue.find({"released": {"$ne": True}}, {"_id": 0}).sort("enqueued_order", 1).to_list(1000)
        released_at = round_down(now(), 1).isoformat()
        for item in items:
            await _release_item(item, released_at)
        if items:
            await db.batch_queue.update_many({"id": {"$in": [i["id"] for i in items]}},
                                             {"$set": {"released": True, "payload": None}})
        record = {"at": time.time(), "count": len(items), "trigger": trigger, "cases": len({i["case_id"] for i in items})}
        STATE["last_release"] = record
        STATE["release_history"].appendleft(record)
        STATE["releases_total"] += 1
        return len(items)


async def scheduler_loop():
    schedule_next()
    while True:
        await asyncio.sleep(0.5)
        if time.time() >= STATE["next_release_at"]:
            try:
                await flush("scheduled")
            finally:
                schedule_next()
