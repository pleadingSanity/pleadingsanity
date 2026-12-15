/* Pleading Sanity — one-tap share
   Works with navigator.share or clipboard toast. Zero trackers. Teal brand. */

window.psShareItem = async ({ title, text, url } = {}) => {
  const shareUrl = url || window.location.href;
  const shareData = {
    title: title || "Pleading Sanity — Rise From Madness",
    text: text || "Free sanctuary, calm games & music. Evolution, Not Erasure.",
    url: shareUrl,
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return true;
    } catch (_) {
      /* user cancelled or unsupported */
    }
  }

  try {
    await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
    showToast("Link copied — paste anywhere");
    return true;
  } catch (_) {
    showToast("Copy failed — long-press the address bar");
    return false;
  }
};

function showToast(msg) {
  const toast = document.createElement("div");
  toast.textContent = msg;
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "24px",
    left: "50%",
    transform: "translateX(-50%)",
    background: "#0b0f19",
    color: "#2dd4bf",
    border: "1px solid #2dd4bf",
    padding: "0.7rem 1.2rem",
    borderRadius: "999px",
    zIndex: "9999",
    fontWeight: "600",
    fontSize: "0.95rem",
    boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
  });
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2400);
}
