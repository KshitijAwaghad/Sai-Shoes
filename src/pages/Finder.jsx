import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { choices, discover, shopUrl } from "../store/discovery";
import { resolveChapters } from "../data/chapters";
import { Icon } from "../components/Brand";

export default function Finder({ products }) {
  const options = choices(products);
  const [activity, setActivity] = useState("");
  const [size, setSize] = useState("");
  const [max, setMax] = useState("");
  const navigate = useNavigate();
  const filters = { activity, size, max: max ? String(Number(max)) : "", finder: true, available: true };
  const { count } = discover(products, filters);
  const photos = resolveChapters(products).filter((chapter) => chapter.featured);
  return (
    <section className="discovery finder">
      <form onSubmit={(e) => { e.preventDefault(); navigate(shopUrl(filters)); }}>
        <h1>Shoe finder<span>.</span></h1>
        <p>Choose where you’re headed, your size and your budget. We’ll show pairs in stock.</p>
        <div className="filter-fields">
          <label>Occasion
            <select required value={activity} onChange={(e) => setActivity(e.target.value)}>
              <option value="">Select an occasion</option>
              {options.activity.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <fieldset><legend>Size</legend>
            <div className="number-keys">{options.size.map((value) => (
              <label key={value}>
                <input type="radio" name="size" value={value} required checked={size === String(value)}
                  onChange={(e) => setSize(e.target.value)} />
                <span>{value}</span>
              </label>
            ))}</div>
          </fieldset>
          <label>Maximum budget in ₹
            <input type="number" min="1" max="99999999" required placeholder="e.g. 3500" value={max} onChange={(e) => setMax(e.target.value)} />
          </label>
        </div>
        <div className="finder-actions">
          <button className="btn btn-dark" type="submit">Show matches <Icon name="arrow" /></button>
          <Link to="/shop" className="text-link">Shop all</Link>
        </div>
        <p role="status">{count ? count + (count === 1 ? " pair matches" : " pairs match") :
          "No matches. Try another occasion, increase the budget or clear a filter in results."}</p>
      </form>
      <div className="finder-strip" aria-hidden="true">
        {photos.map((chapter) => <img key={chapter.slug} alt="" src={chapter.image + "-wide.webp"}
          srcSet={chapter.image + "-thumb.webp 360w, " + chapter.image + "-wide.webp 1774w"}
          sizes="(max-width: 699px) 25vw, 50vw" />)}
      </div>
    </section>
  );
}
