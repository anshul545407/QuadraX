"""One-off cleanup of records created during testing iteration 1 (by id only)."""
import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/backend/.env")
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
B = "SR-3JFD-6QAW-9MZC-2KTP-8YHE-4RNV-K5MX"
NEW = "SR-WQYC-8P0B-1TK0-JXHB-P4FK-HPA0-JST3"

b_msgs = list(db.messages.find({"case_id": B}, {"_id": 0, "id": 1, "seq": 1, "sender": 1}))
print("case B messages:", b_msgs)
ids = [m["id"] for m in b_msgs]
print("del B msgs:", db.messages.delete_many({"id": {"$in": ids}}).deleted_count)
print("del B queue:", db.batch_queue.delete_many({"id": {"$in": ids}}).deleted_count)
print("reset B:", db.cases.update_one({"case_id": B}, {"$set": {"msg_seq": 0, "external_status": "In Review"}}).modified_count)

n_ids = [m["id"] for m in db.messages.find({"case_id": NEW}, {"id": 1})]
q_ids = [q["id"] for q in db.batch_queue.find({"case_id": NEW}, {"id": 1})]
a_ids = [a["id"] for a in db.attachments.find({"case_id": NEW}, {"id": 1})]
print("del NEW msgs:", db.messages.delete_many({"id": {"$in": n_ids}}).deleted_count)
print("del NEW queue:", db.batch_queue.delete_many({"id": {"$in": q_ids}}).deleted_count)
print("del NEW atts:", db.attachments.delete_many({"id": {"$in": a_ids}}).deleted_count)
print("del NEW case:", db.cases.delete_one({"case_id": NEW}).deleted_count)
print("settings:", db.settings.find_one({"_id": "relay"}))
print("case B now:", db.cases.find_one({"case_id": B}, {"_id": 0, "msg_seq": 1, "external_status": 1, "stage_status": 1}))
