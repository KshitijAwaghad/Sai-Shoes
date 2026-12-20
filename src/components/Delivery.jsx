import { useStore } from "../context/StoreContext";
import { defaultOptions, destinations } from "../store/bag";
import { Icon } from "./Brand";

export default function Delivery({ direct = false, methods = false }) {
  const { profile, dispatch } = useStore();
  const { pin, method } = (direct ? profile.directOptions : profile.bagOptions) ?? defaultOptions;
  const destination = destinations.find((d) => d.pin === pin);
  const served = destination && !destination.unavailable;
  const change = (values) => dispatch({ type: "delivery", direct, ...values });
  return (
    <div className="delivery">
      <div className="pin-row">
        <Icon name="pin" />
        <strong>{served ? "Deliver to " + pin : "Unavailable destination"}</strong>
        <label>Change
          <select aria-label="Sample PIN" value={pin} onChange={(event) => change({ pin: event.target.value })}>
            {destinations.map((d) => <option key={d.pin} value={d.pin}>
              {d.city}{!d.unavailable && " · " + d.pin}
            </option>)}
          </select>
        </label>
      </div>
      <p role="status">{served ? destination.city + " · Sample PIN · " +
        (method === "standard" ? "3–5" : "1–2") + " simulated days" : "Delivery unavailable. Change the sample PIN."}</p>
      {methods && served && <fieldset>
        <legend>Delivery method</legend>
        <label><input type="radio" name="method" checked={method === "standard"}
          onChange={() => change({ method: "standard" })} /> Standard · 3–5 days</label>
        <label><input type="radio" name="method" disabled={!destination.express} checked={method === "express"}
          onChange={() => change({ method: "express" })} /> Express · {destination.express ? "1–2 days · ₹149" : "Unavailable"}</label>
        <small>Standard costs ₹99, free from ₹2,999 after discounts.</small>
      </fieldset>}
    </div>
  );
}
