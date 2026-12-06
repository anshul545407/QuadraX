function rounded(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function downloadRecoveryCard(caseId, passcode) {
  const c = document.createElement("canvas");
  c.width = 1400;
  c.height = 800;
  const g = c.getContext("2d");
  g.fillStyle = "#090D16";
  g.fillRect(0, 0, c.width, c.height);
  rounded(g, 40, 40, 1320, 720, 36);
  g.fillStyle = "#161229";
  g.fill();
  g.strokeStyle = "#14B8A6";
  g.lineWidth = 3;
  g.stroke();

  g.fillStyle = "#14B8A6";
  g.font = "600 26px 'JetBrains Mono', monospace";
  g.fillText("ZERO-KNOWLEDGE RECOVERY CARD", 100, 120);
  g.fillStyle = "#FFFFFF";
  g.font = "700 60px 'Chakra Petch', sans-serif";
  g.fillText("ShadowReport", 100, 195);

  const field = (label, value, y) => {
    g.fillStyle = "#94A3B8";
    g.font = "600 22px 'JetBrains Mono', monospace";
    g.fillText(label, 100, y);
    rounded(g, 100, y + 18, 1200, 92, 18);
    g.fillStyle = "#090D16";
    g.fill();
    g.fillStyle = "#06B6D4";
    g.font = "700 38px 'JetBrains Mono', monospace";
    g.fillText(value, 130, y + 78);
  };
  field("CASE ID", caseId, 270);
  field("SECRET PASSCODE", passcode, 430);

  g.fillStyle = "#FBBF24";
  g.font = "600 24px Manrope, sans-serif";
  g.fillText("Store offline. Nobody — not the ICC, not IT — can recover this passcode for you.", 100, 640);
  g.fillStyle = "#94A3B8";
  g.font = "500 21px Manrope, sans-serif";
  g.fillText("Track at: " + window.location.origin + "/track   ·   Team QuadraX", 100, 690);

  c.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shadowreport-recovery-card.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, "image/png");
}
