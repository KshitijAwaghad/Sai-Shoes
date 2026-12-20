import { useState } from "react";

export default function CityTabs({ chapters, active, pending, onSelect }) {
  const [focused, setFocused] = useState(null);
  const selectedIndex = chapters.indexOf(active);
  const stop = chapters.find((city) => city.slug === focused) ?? active;

  function moveFocus(event, index) {
    const count = chapters.length;
    const next = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
  }

  return (
    <div className="city-strip" role="tablist" aria-label="Choose a city"
      style={{ "--count": chapters.length, "--selected": selectedIndex,
        "--column": selectedIndex % 2, "--row": Math.floor(selectedIndex / 2) }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
      }}>
      {chapters.map((chapter, index) => (
        <button key={chapter.slug} id={"tab-" + chapter.slug} role="tab"
          aria-controls="city-scene" aria-selected={chapter === active}
          aria-busy={chapter === pending} tabIndex={chapter === stop ? 0 : -1}
          onFocus={() => setFocused(chapter.slug)}
          onKeyDown={(event) => moveFocus(event, index)}
          onClick={() => onSelect(chapter)}>
          <img src={chapter.image + "-thumb.webp"} alt="" width="360" height="200"
            onError={(event) => { event.currentTarget.hidden = true; }} />
          <span><time>{chapter.time}</time><strong>{chapter.city}</strong></span>
        </button>
      ))}
    </div>
  );
}
