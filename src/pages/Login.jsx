import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { personas } from "../store/state";

export function ResetDemo() {
  const { switchProfile, dispatch, temporary } = useStore();
  const navigate = useNavigate();
  async function reset() {
    if (!window.confirm("Reset the demo in this browser for all sample profiles? This clears demo orders, tickets, bags and saved settings, and restores the starter catalogue. Original Sai Shoes data and theme are kept.")) return;
    if (await dispatch({ type: "reset" }, "Demo reset")) {
      switchProfile(personas[0]);
      navigate("/shop");
    }
  }
  return <button className="text-btn checkout-link" onClick={reset}>Reset {temporary ? "temporary session" : "demo data"}</button>;
}

export default function Login({ staff = false }) {
  const { persona, switchProfile, dispatch, products, profile } = useStore();
  const removed = profile.wishlist.filter((id) => !products.some((product) => product.id === id));
  const navigate = useNavigate();
  const choices = personas.filter((p) => (p.role === "admin") === staff);

  function enter(profile) {
    switchProfile(profile);
    navigate(profile.role === "admin" ? "/admin/dashboard" : "/shop");
  }

  return (
    <section className="container profile-layout section">
      <div>
        <p className="eyebrow">Sai Shoes / {staff ? "Demo tools" : "Demo store"}</p>
        <h1>{staff ? "Staff view" : "Who’s shopping?"}</h1>
        <p className="muted">{staff
          ? "Edit the sample catalogue shared by all profiles in this browser. Anyone can try this simulated staff role."
          : "Each profile has its own cart and saved pairs. Switch any time. No account or personal details needed."}</p>
        <p className="tiny">No money moves. Nothing ships.</p>
        {!staff && removed.map((id) => (
          <p key={id} className="repair">Saved pair #{id} is no longer available.{" "}
            <button className="text-btn text-link" onClick={() => dispatch({ type: "wishlist", id })}>Remove from saved</button>
          </p>
        ))}
      </div>
      <div>
        {choices.map((choice) => (
          <button key={choice.id} className="profile-row" onClick={() => enter(choice)}>
            <span><strong>{choice.name}</strong>{choice.id === persona.id && " · Current"}
              <span className="muted tiny">{choice.detail}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </button>
        ))}
        <div className="profile-tools">
          {!staff && <Link className="text-link" to="/orders">My orders</Link>}
          <Link className="text-link" to={staff ? "/login" : "/admin/login"}>
            {staff ? "Shopper profiles" : "Try staff view"}
          </Link>
          {staff && <ResetDemo />}
        </div>
      </div>
    </section>
  );
}
