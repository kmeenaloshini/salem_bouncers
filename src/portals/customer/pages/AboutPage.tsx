
import Image from "next/image";
import Link from "next/link";

const services = [
  {
    number: "01",
    title: "Celebrity & VIP Bouncers",
    description:
      "Professional security presence and personal protection for VIP guests and special appearances.",
    image: "/images/about-hero.png",
  },
  {
    number: "02",
    title: "Wedding Event Security",
    description:
      "Organised security support for wedding venues, guest entrances and special celebrations.",
    image: "/images/about-event.png",
  },
  {
    number: "03",
    title: "Stage Decoration",
    description:
      "Event stage and venue decoration services to complement your special occasion.",
    image: "/images/about-event.png",
  },
  {
    number: "04",
    title: "Welcome Girls",
    description:
      "Guest welcoming and hospitality support for celebrations and formal events.",
    image: "/images/about-team.png",
  },
  {
    number: "05",
    title: "Lady Bouncers",
    description:
      "Female security personnel for events requiring dedicated female security staff.",
    image: "/images/about-team.png",
  },
  {
    number: "06",
    title: "PSO Services",
    description:
      "Personal security officer services based on individual requirements.",
    image: "/images/about-hero.png",
  },
];

const advantages = [
  {
    icon: "✦",
    title: "Requirement-based Service",
    description:
      "Service arrangements can be planned around your event type and requirements.",
  },
  {
    icon: "◈",
    title: "Staff Selection",
    description:
      "Explore staff profiles and relevant details before requesting your booking.",
  },
  {
    icon: "◎",
    title: "Availability Review",
    description:
      "Our team reviews staff availability before sharing a quotation.",
  },
  {
    icon: "◇",
    title: "Flexible Pricing",
    description:
      "Choose between consultancy-based and package-based enquiries.",
  },
];

const steps = [
  ["01", "Share Your Requirements", "Tell us about your event, location, date and service needs."],
  ["02", "Availability Review", "Our team reviews the requirements and staff availability."],
  ["03", "Receive Your Quotation", "We prepare a quotation based on your requested services."],
  ["04", "Confirm Your Booking", "Once the details are agreed, your booking can be confirmed."],
];

export default function About() {
  return (
    <main className="overflow-hidden bg-[#FAF9F6] text-[#292929]">

      {/* HERO */}
      <section className="relative isolate min-h-[590px] overflow-hidden bg-[#171717]">
        <Image
          src="/images/about-hero.png"
          alt="Professional event security team at a luxury event"
          fill
          priority
          className="object-cover object-center"
          sizes="100vw"
        />

        {/* Image overlays */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#111111] via-[#171717]/90 to-[#171717]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/70 via-transparent to-black/10" />

        {/* Decorative corners */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border border-[#FFC107]/20" />
        <div className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 rounded-full border border-[#FFC107]/30" />
        <div className="pointer-events-none absolute -bottom-36 left-[38%] h-80 w-80 rounded-full bg-[#FFC107]/10 blur-3xl" />

        <div className="relative mx-auto flex min-h-[590px] max-w-7xl items-center px-5 py-20 sm:px-8 lg:px-12">
          <div className="max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-3 rounded-full border border-[#FFC107]/40 bg-black/30 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#FFC107]">
              <span className="h-2 w-2 rounded-full bg-[#FFC107]" />
              About Salem Bouncers
            </div>

            <h1 className="font-heading text-5xl font-semibold leading-[1.12] text-white sm:text-6xl lg:text-7xl">
              Security with
              <span className="block bg-gradient-to-r from-[#FFD54F] via-[#FFC107] to-[#D99B00] bg-clip-text text-transparent">
                Presence.
              </span>
              Events with
              <span className="block">Excellence.</span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-8 text-white/75 sm:text-lg">
              From VIP protection to wedding celebrations, Salem Bouncers
              brings security and event support together around your
              requirements.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                href="/customer/booking"
                className="rounded-full bg-gradient-to-r from-[#FFD54F] to-[#E0A800] px-7 py-3.5 text-sm font-bold text-[#202020] shadow-lg shadow-yellow-500/20 transition hover:-translate-y-1 hover:shadow-yellow-500/30"
              >
                Explore Our Services →
              </Link>

              <Link
                href="/customer/contact"
                className="rounded-full border border-white/40 px-7 py-3.5 text-sm font-semibold text-white transition hover:border-[#FFC107] hover:bg-white/10"
              >
                Contact Us
              </Link>
            </div>

            <div className="mt-12 flex flex-wrap gap-8 border-t border-white/15 pt-7">
              <div>
                <p className="font-heading text-3xl text-[#FFC107]">06</p>
                <p className="mt-1 text-xs text-white/60">Service Categories</p>
              </div>
              <div>
                <p className="font-heading text-3xl text-[#FFC107]">02</p>
                <p className="mt-1 text-xs text-white/60">Pricing Models</p>
              </div>
              <div>
                <p className="font-heading text-3xl text-[#FFC107]">01</p>
                <p className="mt-1 text-xs text-white/60">Dedicated Team</p>
              </div>
            </div>
          </div>
        </div>

        {/* Gold bottom line */}
        <div className="absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-[#9A6B00] via-[#FFC107] to-[#9A6B00]" />
      </section>

      {/* INTRODUCTION */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:px-12 lg:py-28">
        <div className="relative">
          <div className="absolute -left-4 -top-4 h-24 w-24 rounded-tl-[40px] border-l-2 border-t-2 border-[#E0A800]" />

          <div className="relative h-[390px] overflow-hidden rounded-[28px] shadow-xl">
            <Image
              src="/images/about-team.png"
              alt="Event security personnel"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>

          <div className="absolute -bottom-6 -right-3 rounded-2xl border border-[#FFC107]/40 bg-[#242424] p-5 text-white shadow-xl sm:-right-6">
            <p className="font-heading text-2xl text-[#FFC107]">Salem</p>
            <p className="mt-1 text-xs tracking-widest text-white/70">
              TAMIL NADU, INDIA
            </p>
          </div>
        </div>

        <div className="pt-5">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#B8860B]">
            Who We Are
          </p>

          <h2 className="mt-4 font-heading text-4xl font-semibold leading-tight sm:text-5xl">
            Making Every
            <span className="block text-[#B8860B]">Event Feel Secure.</span>
          </h2>

          <p className="mt-6 leading-8 text-[#666666]">
            Salem Bouncers is a bouncer and event management service based
            in Ammapet, Salem. We provide a range of services for events,
            celebrations and personal security requirements.
          </p>

          <p className="mt-4 leading-8 text-[#666666]">
            Our approach begins with understanding your requirements,
            reviewing availability and arranging suitable services
            through a clear quotation and booking process.
          </p>

          <div className="mt-8 border-l-4 border-[#FFC107] bg-white px-5 py-4 shadow-sm">
            <p className="font-heading text-xl italic text-[#292929]">
              Your event. Your requirements. A service planned around you.
            </p>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="bg-white px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#B8860B]">
              What We Offer
            </p>
            <h2 className="mt-4 font-heading text-4xl font-semibold sm:text-5xl">
              Our <span className="text-[#B8860B]">Services</span>
            </h2>
            <p className="mt-5 leading-7 text-[#777777]">
              Explore our range of security and event management services.
            </p>
          </div>

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <article
                key={service.number}
                className="group overflow-hidden rounded-[22px] border border-[#E9E5DC] bg-[#FAF9F6] transition duration-300 hover:-translate-y-2 hover:border-[#E0A800] hover:shadow-xl hover:shadow-[#B8860B]/10"
              >
                <div className="relative h-56 overflow-hidden">
                  <Image
                    src={service.image}
                    alt={service.title}
                    fill
                    className="object-cover transition duration-700 group-hover:scale-110"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

                  <span className="absolute left-5 top-5 rounded-full border border-white/30 bg-black/40 px-3 py-1 text-xs font-semibold text-[#FFD54F] backdrop-blur">
                    {service.number}
                  </span>

                  <h3 className="absolute bottom-5 left-5 right-5 font-heading text-2xl font-semibold text-white">
                    {service.title}
                  </h3>
                </div>

                <div className="p-6">
                  <p className="min-h-[72px] text-sm leading-7 text-[#707070]">
                    {service.description}
                  </p>

                  <Link
                    href="/customer/booking"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#9A7000] transition group-hover:gap-4"
                  >
                    Enquire Now <span>→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE US */}
      <section className="relative overflow-hidden bg-[#202020] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-24">
        <div className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full border border-[#FFC107]/15" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-[#FFC107]/5 blur-3xl" />

        <div className="relative mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#FFC107]">
              The Salem Bouncers Difference
            </p>
            <h2 className="mt-4 font-heading text-4xl font-semibold sm:text-5xl">
              Why Choose <span className="text-[#FFC107]">Us?</span>
            </h2>
            <p className="mt-5 leading-7 text-white/60">
              A straightforward process designed to help you explore
              services and plan your event requirements.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {advantages.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-7 transition hover:border-[#FFC107]/60 hover:bg-white/[0.07]"
              >
                <div className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#B8860B] text-2xl text-[#202020]">
                  {item.icon}
                </div>
                <h3 className="font-heading text-xl font-semibold">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-white/55">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#B8860B]">
            Simple Booking Journey
          </p>
          <h2 className="mt-4 font-heading text-4xl font-semibold sm:text-5xl">
            How It <span className="text-[#B8860B]">Works</span>
          </h2>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-4">
          {steps.map(([number, title, description], index) => (
            <div key={number} className="relative rounded-2xl border border-[#E9E5DC] bg-white p-7 shadow-sm">
              <span className="font-heading text-5xl font-semibold text-[#E0A800]/30">
                {number}
              </span>
              <h3 className="mt-5 font-heading text-xl font-semibold">
                {title}
              </h3>
              <p className="mt-3 text-sm leading-7 text-[#777777]">
                {description}
              </p>
              {index !== 3 && (
                <span className="absolute -right-3 top-10 z-10 hidden text-2xl text-[#D6A300] md:block">
                  →
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* PRICING MODELS */}
      <section className="bg-[#F0EEE8] px-5 py-20 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#B8860B]">
              Booking Options
            </p>
            <h2 className="mt-4 font-heading text-4xl font-semibold sm:text-5xl">
              Flexible <span className="text-[#B8860B]">Pricing</span>
            </h2>
            <p className="mt-5 leading-7 text-[#777777]">
              Choose the enquiry model that best matches your service
              requirements. Final pricing is shared after reviewing your
              request.
            </p>
          </div>

          <div className="mt-12 grid gap-7 md:grid-cols-2">
            <div className="rounded-[24px] border border-[#E0A800]/40 bg-white p-8 shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
              <div className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF4C7] text-2xl text-[#A87900]">
                ◈
              </div>
              <h3 className="font-heading text-2xl font-semibold">
                Consultancy Model
              </h3>
              <p className="mt-4 leading-7 text-[#777777]">
                A consultancy-based arrangement where the agreed commission
                is calculated from the bouncer&apos;s earnings.
              </p>
              <p className="mt-5 text-xs text-[#9A7000]">
                Terms and commission percentage are subject to confirmation.
              </p>
            </div>

            <div className="rounded-[24px] bg-[#242424] p-8 text-white shadow-xl transition hover:-translate-y-1">
              <div className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#B8860B] text-2xl text-[#242424]">
                ✦
              </div>
              <h3 className="font-heading text-2xl font-semibold">
                Package Model
              </h3>
              <p className="mt-4 leading-7 text-white/65">
                A service-based package arrangement depending on the type
                of event and the services requested.
              </p>
              <p className="mt-5 text-xs text-[#FFD54F]">
                Package details and final pricing are shared after review.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* GALLERY FEATURE */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:px-12 lg:py-24">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#B8860B]">
            Event Highlights
          </p>
          <h2 className="mt-4 font-heading text-4xl font-semibold sm:text-5xl">
            Every Detail
            <span className="block text-[#B8860B]">Matters.</span>
          </h2>
          <p className="mt-6 leading-8 text-[#777777]">
            Explore the atmosphere of event security and event management.
            Our gallery can showcase approved photographs and videos from
            previous events.
          </p>

          <Link
            href="/customer/gallery"
            className="mt-8 inline-flex rounded-full bg-[#242424] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#B8860B]"
          >
            View Gallery →
          </Link>
        </div>

        <div className="relative h-[350px] overflow-hidden rounded-[28px] shadow-xl sm:h-[430px]">
          <Image
            src="/images/about-event.png"
            alt="Event security and venue atmosphere"
            fill
            className="object-cover"
            sizes="(max-width: 1024px) 100vw, 50vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <p className="absolute bottom-7 left-7 font-heading text-2xl text-white">
            Professional Event Support
          </p>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative overflow-hidden bg-[#1D1D1D] px-5 py-20 text-center sm:px-8">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full border border-[#FFC107]/20" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full border border-[#FFC107]/20" />

        <div className="relative mx-auto max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#FFC107]">
            Let&apos;s Plan Your Event
          </p>
          <h2 className="mt-5 font-heading text-4xl font-semibold leading-tight text-white sm:text-5xl">
            Looking for Security
            <span className="block text-[#FFC107]">
              or Event Services?
            </span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-7 text-white/60">
            Tell us what you need. Our team will review your requirements
            and get back to you with the next steps.
          </p>

          <Link
            href="/customer/booking"
            className="mt-9 inline-flex rounded-full bg-gradient-to-r from-[#FFD54F] to-[#D99B00] px-9 py-4 text-sm font-bold text-[#202020] shadow-lg shadow-yellow-500/20 transition hover:-translate-y-1"
          >
            Start Your Enquiry →
          </Link>
        </div>
      </section>
    </main>
  );
}
