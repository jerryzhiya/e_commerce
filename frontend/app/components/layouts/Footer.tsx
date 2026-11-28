"use client";

import React, { useState } from "react";

export function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="relative border-t border-white/15 bg-[#0D0D0D] text-[#F8F7F4]">
      <div className="mx-auto max-w-[1440px] px-6 py-16 lg:px-12 lg:py-20">
        {/* Top Row: Brand & Abuja Private Client Notes */}
        <div className="grid gap-10 border-b border-white/15 pb-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <span className="font-[family-name:var(--font-serif)] text-3xl tracking-[0.22em] text-[#F8F7F4]">
              D &amp; N
            </span>
            <p className="mt-3 font-[family-name:var(--font-serif)] text-xl text-[#F8F7F4]">
              Abuja Private Client Notes
            </p>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A8A298]">
              Receive Abuja private salon previews, bespoke tailoring invitations, and seasonal releases across the Federal Capital Territory.
            </p>
          </div>

          <form
            onSubmit={handleSubscribe}
            className="flex flex-col gap-3 sm:flex-row lg:col-span-6 lg:justify-end"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address for Abuja private client notes"
              className="w-full border-b border-white/40 bg-transparent px-1 py-2.5 text-xs text-[#F8F7F4] placeholder:text-[#A8A298] focus:border-[#B4975A] focus:outline-none sm:w-72"
            />
            <button
              type="submit"
              className="bg-[#B4975A] px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#0D0D0D] transition hover:bg-[#F8F7F4] hover:text-[#0D0D0D]"
            >
              {subscribed ? "Subscribed" : "Join List"}
            </button>
          </form>
        </div>

        {/* 4-Column Directory */}
        <div className="grid grid-cols-2 gap-10 py-14 md:grid-cols-4">
          <div>
            <h5 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B4975A]">
              Client Services
            </h5>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A8A298]">
              <li><a href="#atelier-standard" className="hover:text-[#F8F7F4]">Abuja Private Fittings</a></li>
              <li><a href="#atelier-standard" className="hover:text-[#F8F7F4]">FCT Client Concierge</a></li>
              <li><a href="#curated-pieces" className="hover:text-[#F8F7F4]">Same-Day Abuja Dispatch</a></li>
              <li><a href="#atelier-standard" className="hover:text-[#F8F7F4]">Garment Care Guide</a></li>
            </ul>
          </div>

          <div>
            <h5 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B4975A]">
              Maison
            </h5>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A8A298]">
              <li><a href="#atelier-standard" className="hover:text-[#F8F7F4]">Our Heritage</a></li>
              <li><a href="#atelier-standard" className="hover:text-[#F8F7F4]">Savoir-Faire</a></li>
              <li><a href="#curated-collections" className="hover:text-[#F8F7F4]">Journal</a></li>
              <li><a href="#atelier-standard" className="hover:text-[#F8F7F4]">Careers</a></li>
            </ul>
          </div>

          <div>
            <h5 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B4975A]">
              Abuja Salons &amp; Appointments
            </h5>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A8A298]">
              <li>Abuja · Maitama Salon</li>
              <li>Abuja · Wuse II Suite</li>
              <li>Abuja · Asokoro Private Appointments</li>
              <li><a href="#atelier-standard" className="underline hover:text-[#F8F7F4]">Book an Abuja Styling Session</a></li>
            </ul>
          </div>

          <div>
            <h5 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B4975A]">
              Abuja Contact
            </h5>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A8A298]">
              <li><a href="tel:+2348000000000" className="hover:text-[#F8F7F4]">+234 800 000 0000</a></li>
              <li><a href="mailto:concierge@dncollections.ng" className="hover:text-[#F8F7F4]">concierge@dncollections.ng</a></li>
              <li>Abuja, FCT · Mon—Sat 9:00—19:00 WAT</li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Strip */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-8 text-[10px] uppercase tracking-[0.18em] text-[#A8A298] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} D &amp; N — ABUJA, NIGERIA</p>
          <div className="flex gap-6">
            <span>Privacy</span>
            <span>Terms</span>
            <span>Accessibility</span>
          </div>
          <p>ABUJA · FCT · NATIONWIDE</p>
        </div>
      </div>

      {/* Floating WhatsApp Private Concierge Pill */}
      <a
        href="https://wa.me/2348000000000"
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2.5 border border-[#B4975A] bg-[#161616] px-4 py-3 text-[10px] font-medium uppercase tracking-[0.18em] text-[#F8F7F4] shadow-xl transition hover:bg-[#B4975A] hover:text-[#0D0D0D]"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B4975A] text-[9px] font-bold text-[#0D0D0D]">
          WA
        </span>
        <span>Abuja Concierge</span>
      </a>
    </footer>
  );
}