import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { destinations } from "../store/bag";
import { payments } from "../store/checkout";
import { money, shipping } from "../store/pricing";
import { personas } from "../store/state";
import { Icon } from "./Brand";
import ShopDialog from "./ShopDialog";

export function ShopperChoice({ onSwitch, disabled }) {
  const [open, setOpen] = useState(false);
  const { persona } = useStore();
  return <>
    <button type="button" className="text-btn checkout-link" aria-haspopup="dialog" disabled={disabled}
      aria-label={"Switch shopper · " + persona.name} onClick={() => setOpen(true)}>
      {persona.name} <span aria-hidden="true">↓</span>
    </button>
    {open && <ShopDialog title="Who’s shopping?" onClose={() => setOpen(false)}>
      <p>Each demo shopper has a separate bag and address book. Switching keeps your current selection in this profile.</p>
      {personas.filter((p) => p.role !== "admin").map((p) =>
        <button key={p.id} className="checkout-option" aria-pressed={p.id === persona.id}
          onClick={() => { setOpen(false); onSwitch(p); }}>
          <strong>{p.name}</strong><small>{p.detail}</small>
        </button>)}
    </ShopDialog>}
  </>;
}

function AddressBook({ selected, choose }) {
  const { profile, dispatch } = useStore();
  const saved = profile.addresses;
  const choices = [...destinations].sort((a, b) => Number(saved.includes(b.pin)) - Number(saved.includes(a.pin)));
  return <>
    <p>Choose a sample destination. Saved locations stay in this demo profile.</p>
    {choices.map(({ city, pin, unavailable }) => (
      <div className="address-choice" key={pin}>
        <button className="checkout-option" aria-pressed={pin === selected} onClick={() => choose({ pin })}>
          <strong>{city}</strong>
          {!unavailable && <span>{pin}</span>}
        </button>
        {!unavailable && <button className="text-btn checkout-link" aria-pressed={saved.includes(pin)}
          aria-label={"Save " + city + " address"} onClick={() => dispatch({ type: "address", pin })}>
          {saved.includes(pin) ? "Saved ✓" : "Save"}
        </button>}
      </div>
    ))}
  </>;
}

export function DeliveryChoice({ review, onChange, disabled }) {
  const [dialog, setDialog] = useState("");
  const { destination, options, deliverable, summary } = review;
  const express = options.method === "express";
  function choose(values) {
    setDialog("");
    onChange(values);
  }
  return <>
    <div className="checkout-row">
      <Icon name="pin" />
      <div><strong>Sample address</strong>
        <p>{deliverable ? destination.city + " · " + destination.pin : "Delivery unavailable. Choose a different sample PIN."}</p>
      </div>
      <button className="text-btn checkout-link" disabled={disabled} aria-label="Change sample address" aria-haspopup="dialog"
        onClick={() => setDialog("address")}>Change</button>
    </div>
    {deliverable && <div className="checkout-row">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" />
      </svg>
      <div><strong>{express ? "Express" : "Standard"} delivery</strong>
        <p>{express ? "1–2" : "3–5"} simulated days</p>
      </div>
      <button className="text-btn checkout-link" disabled={disabled} aria-label="Change delivery speed" aria-haspopup="dialog"
        onClick={() => setDialog("speed")}>Change</button>
    </div>}
    {dialog === "address" && <ShopDialog title="Sample address book" onClose={() => setDialog("")}>
      <AddressBook selected={options.pin} choose={choose} />
    </ShopDialog>}
    {dialog === "speed" && <ShopDialog title="Delivery speed" onClose={() => setDialog("")}>
      {["standard", "express"].map((method) => {
        const fast = method === "express";
        const blocked = fast && !destination?.express;
        const fee = shipping(summary.subtotal - summary.discount, method);
        return <button className="checkout-option" key={method} disabled={blocked}
          aria-pressed={options.method === method} onClick={() => choose({ method })}>
          <strong>{fast ? "Express" : "Standard"}</strong>
          <span>{blocked ? "Unavailable" : (fast ? "1–2 days · " : "3–5 days · ") + (fee ? money(fee) : "Free")}</span>
        </button>;
      })}
      <p>All delivery times are simulated.</p>
    </ShopDialog>}
  </>;
}

export function PaymentChoice({ payment, setPayment, outcome, setOutcome, cod, disabled }) {
  return (
    <fieldset className="payment-choice" disabled={disabled}>
      <legend>Payment method</legend>
      {payments.map(({ id, label }) => (
        <label key={id}>
          <input type="radio" name="payment" value={id} checked={payment === id} disabled={id === "cod" && !cod}
            onChange={() => { setPayment(id); if (id === "cod") setOutcome("success"); }} />
          {label}
        </label>
      ))}
      {!cod && <p className="checkout-note">Cash on delivery requires standard delivery to Pune, Delhi or Mumbai and up to ₹5,000 in merchandise after discounts.</p>}
      {payment === "card" && <p className="checkout-note">A fictional saved card will be used in this simulation.</p>}
      {payment === "cod" && cod ? <p className="checkout-note">The demo amount stays due until simulated delivery.</p> :
        <label className="scenario">Demo outcome
          <select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="pending">Pending</option>
          </select>
        </label>}
    </fieldset>
  );
}
