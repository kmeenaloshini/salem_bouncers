
"use client";

import { CONTACT } from "@/data/mock";
import {
  FaEnvelope,
  FaPhoneAlt,
  FaWhatsapp,
  FaMapMarkerAlt,
  FaDirections,
} from "react-icons/fa";

const address =
  "Ammapet Colony, Mariyappanagar, Salem, Tamil Nadu 636014";

const mapUrl = `https://www.google.com/maps?q=${encodeURIComponent(
  address
)}&output=embed`;

const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
  address
)}`;

export default function Footer() {
  return (
    <footer className="bg-ink-deep py-12 text-sm text-stone-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">

          {/* LEFT: Company and contact details */}
          <div className="grid gap-8 sm:grid-cols-2">

            <div>
              <h3 className="mb-4 text-lg font-bold text-brand">
                Salem Bouncers
              </h3>

              <p className="max-w-sm leading-7">
                Professional bouncers and event management
                across Salem and Tamil Nadu.
              </p>

              <div className="mt-6 flex items-start gap-3">
                <FaMapMarkerAlt
                  className="mt-1 shrink-0 text-brand"
                  size={17}
                />

                <div>
                  <h4 className="mb-2 font-semibold text-white">
                    Our Location
                  </h4>
                  <p className="leading-7">
                    {address}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-4 text-lg font-bold text-brand">
                Reach Us
              </h3>

              <a
                href={`mailto:${CONTACT.email}`}
                className="mb-4 flex items-center gap-3 transition hover:text-brand"
              >
                <FaEnvelope size={16} />
                <span>{CONTACT.email}</span>
              </a>

              <a
                href={`tel:${CONTACT.phone}`}
                className="mb-4 flex items-center gap-3 transition hover:text-brand"
              >
                <FaPhoneAlt size={16} />
                <span>{CONTACT.phone}</span>
              </a>

              <a
                href={`https://wa.me/${CONTACT.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mb-4 flex items-center gap-3 text-green-500 transition hover:text-green-400"
              >
                <FaWhatsapp size={19} />
                WhatsApp Us
              </a>

              <p className="mt-5">
                Instagram · Google Reviews
              </p>
            </div>
          </div>

          {/* RIGHT: Google Map */}
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-brand">
                Find Us on Map
              </h3>

              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs font-semibold text-brand transition hover:text-white"
              >
                <FaDirections size={16} />
                Get Directions
              </a>
            </div>

            <div className="overflow-hidden rounded-xl border border-brand/40 bg-black shadow-[0_0_25px_rgba(245,184,0,0.10)]">
              <iframe
                title="Salem Bouncers Location - Ammapet Colony, Salem"
                src={mapUrl}
                width="100%"
                height="280"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <p className="mt-3 flex items-center gap-2 text-xs text-stone-500">
              <FaMapMarkerAlt className="text-brand" />
              Ammapet Colony, Mariyappanagar, Salem – 636014
            </p>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="mt-10 border-t border-white/10 pt-6">
          <p className="text-xs leading-6">
            © Salem Bouncers · UI prototype with dummy data ·
            Client, VIP and event photos are published only with permission.
          </p>
        </div>
      </div>
    </footer>
  );
}