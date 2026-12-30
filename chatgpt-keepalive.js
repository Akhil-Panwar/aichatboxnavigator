(() => {
  if (window.__AICN_IO_PATCHED__) return;
  window.__AICN_IO_PATCHED__ = true;

  const NativeIO = window.IntersectionObserver;
  if (typeof NativeIO !== "function") return;

  const TURN_SELECTOR =
    '[data-turn-id-container], [data-turn-id], [data-turn-key], [data-content-search-turn-key], article[data-testid^="conversation-turn"]';

  function isTurnElement(target) {
    return (
      target instanceof Element &&
      (target.matches(TURN_SELECTOR) ||
        (target.hasAttribute("data-turn") && target.closest("main") !== null))
    );
  }

  function isHiddenOrDetached(entry) {
    const el = entry.target;
    if (!el || !el.isConnected) return true;
    if (el.closest("[hidden], [inert]")) return true;
    const rect = entry.boundingClientRect;
    if (rect && rect.width === 0 && rect.height === 0) return true;
    return false;
  }

  function spoofEntry(entry) {
    if (!entry || entry.isIntersecting || !isTurnElement(entry.target) || isHiddenOrDetached(entry)) {
      return entry;
    }

    const rect =
      entry.boundingClientRect ||
      (typeof entry.target.getBoundingClientRect === "function"
        ? entry.target.getBoundingClientRect()
        : { top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0, x: 0, y: 0 });

    const proto =
      typeof IntersectionObserverEntry !== "undefined"
        ? IntersectionObserverEntry.prototype
        : Object.prototype;

    return Object.create(proto, {
      target: { value: entry.target, enumerable: true },
      time: { value: entry.time, enumerable: true },
      isIntersecting: { value: true, enumerable: true },
      intersectionRatio: { value: 1, enumerable: true },
      boundingClientRect: { value: rect, enumerable: true },
      intersectionRect: { value: rect, enumerable: true },
      rootBounds: { value: entry.rootBounds ?? null, enumerable: true }
    });
  }

  const PatchedIO = new Proxy(NativeIO, {
    construct(Target, args, newTarget) {
      const [callback, options] = args;
      if (typeof callback !== "function") {
        return Reflect.construct(Target, args, newTarget === PatchedIO ? Target : newTarget);
      }

      const wrappedCallback = function (entries, observer) {
        const mapped = Array.isArray(entries) ? entries.map(spoofEntry) : entries;
        return callback.call(this, mapped, observer);
      };

      const instance = Reflect.construct(
        Target,
        [wrappedCallback, options],
        newTarget === PatchedIO ? Target : newTarget
      );

      const origTakeRecords = instance.takeRecords.bind(instance);
      instance.takeRecords = function () {
        const records = origTakeRecords();
        return Array.isArray(records) ? records.map(spoofEntry) : records;
      };

      return instance;
    }
  });

  try {
    Object.defineProperty(window, "IntersectionObserver", {
      value: PatchedIO,
      writable: true,
      configurable: true
    });
  } catch {
    window.IntersectionObserver = PatchedIO;
  }
})();
//new comment added to check branch 