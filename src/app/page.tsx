import SellForm from "@/components/SellForm";

const STEPS = [
  { title: "Tell us about it", body: "Year, make, model, mileage, and a few photos. Takes about two minutes." },
  { title: "Name your price", body: "You set the number. No haggling games, no obligation." },
  { title: "We reach out", body: "We review every offer and contact you directly, usually within a day." },
];

export default function Home() {
  return (
    <>
      <section className="bg-navy pb-28 pt-12 text-white sm:pt-16">
        <div className="mx-auto max-w-5xl px-5">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-gold">We buy cars</p>
          <h1 className="max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Your car might be someone&rsquo;s hidden treasure.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/80">
            Skip the dealership and the online listing hassle. Send us your car, set your price, and we&rsquo;ll get
            back to you. Any make, any model, any condition.
          </p>

          <ol className="mt-10 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <span className="font-display text-2xl font-semibold text-gold">{i + 1}</span>
                <h2 className="mt-1 font-semibold">{s.title}</h2>
                <p className="mt-1 text-sm text-white/70">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="sell" className="mx-auto -mt-16 max-w-3xl scroll-mt-6 px-4 pb-16">
        <div className="rounded-3xl bg-paper p-6 shadow-xl shadow-navy/10 ring-1 ring-line sm:p-10">
          <h2 className="font-display text-3xl font-semibold text-ink">Send us your car</h2>
          <p className="mb-8 mt-1 text-muted">Free, no obligation, and no account needed.</p>
          <SellForm />
        </div>
      </section>
    </>
  );
}
