(() => {
  const frame = document.getElementById("station-facebook-feed");
  const timelineLink = document.getElementById("station-facebook-timeline");
  if (!frame || !timelineLink) return;

  const feedUrl = new URL(timelineLink.href);
  let currentWidth = 0;
  let resizeTimer;

  function sizeFeed() {
    const width = Math.max(180, Math.min(500, frame.clientWidth));
    if (width === currentWidth) return;

    currentWidth = width;
    feedUrl.searchParams.set("width", width);
    feedUrl.searchParams.set("small_header", width < 350);
    feedUrl.searchParams.set("hide_cover", width < 350);
    frame.src = feedUrl.href;
    timelineLink.href = feedUrl.href;
  }

  frame.hidden = false;
  sizeFeed();
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(sizeFeed, 200);
  });
})();
