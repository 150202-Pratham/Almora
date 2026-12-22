import { FiArrowRight, FiScissors, FiSun, FiUsers } from 'react-icons/fi';
import { Button, Reveal } from '../components/ui';
import craftImage from '../assets/home/editorial-craft.jpg';
import womenImage from '../assets/home/look-women.jpg';

const VALUES = [
  {
    icon: FiScissors,
    title: 'Cut in small runs',
    copy: 'Every style is made in a limited batch, so nothing is overproduced and nothing ends up as deadstock.',
  },
  {
    icon: FiSun,
    title: 'Natural fibres',
    copy: 'Linen, cotton and merino — chosen for how they breathe, drape and soften with wear.',
  },
  {
    icon: FiUsers,
    title: 'Made with people',
    copy: 'We work directly with tailors and weavers in the hills, and pay for the work rather than the margin.',
  },
];

const AboutUs = () => (
  <div>
    <section className="shell py-12 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-accent">About Almora</p>
        <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-6xl">
          Fewer pieces,
          <br />
          made properly.
        </h1>
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Almora is a small studio in the Kumaon hills making clothing the slow way: natural cloth,
          limited runs, and construction that can be repaired instead of replaced.
        </p>
      </div>
    </section>

    <section className="shell pb-12 lg:pb-20">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-16">
        <div className="lg:col-span-7">
          <Reveal>
            <div className="aspect-landscape overflow-hidden rounded-3xl bg-surface-alt">
              <img
                src={womenImage}
                alt="Model walking in a long sand wool coat"
                className="h-full w-full object-cover"
              />
            </div>
          </Reveal>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Our story</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            It started with a coat that didn’t last a season.
          </h2>
          <div className="mt-4 space-y-3 text-[13px] leading-relaxed text-muted sm:text-sm">
            <p>
              We wanted a wardrobe that worked together and lasted longer than the trend cycle — and
              couldn’t find it at a price that made sense, or a quality that held up.
            </p>
            <p>
              So we began with one tailor, one bolt of linen and a rule we still keep: if it can’t be
              repaired, it shouldn’t be made.
            </p>
            <p>
              Today the range is deliberately small. Every piece is designed to sit beside the others,
              in a palette that doesn’t expire.
            </p>
          </div>
          <Button to="/products" className="mt-6">
            See the collection <FiArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>

    <section className="border-y border-line bg-surface py-14 lg:py-20">
      <div className="shell">
        <h2 className="max-w-lg text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          What we mean by considered
        </h2>

        <div className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-8">
          {VALUES.map(({ icon: Icon, title, copy }, index) => (
            <Reveal key={title} delay={index * 0.05}>
              <div className="flex h-full flex-col rounded-2xl border border-line bg-canvas p-6">
                <Icon aria-hidden="true" className="h-5 w-5 text-accent" />
                <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{copy}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>

    <section className="shell py-14 lg:py-20">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-16">
        <div className="order-2 lg:order-1 lg:col-span-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">The studio</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Cloth, thread, and not much else.
          </h2>
          <p className="mt-4 text-[13px] leading-relaxed text-muted sm:text-sm">
            Our workroom keeps to the basics: undyed linen, wool with a visible weave, and thread that
            matches the cloth rather than the season. Trims are minimal because they’re the first thing
            to fail.
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-muted sm:text-sm">
            Orders are packed by the same people who cut them. If something arrives less than perfect,
            write to us and we’ll make it right.
          </p>
          <Button to="/contact-us" variant="outline" className="mt-6">
            Talk to the studio
          </Button>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-7">
          <Reveal>
            <div className="aspect-landscape overflow-hidden rounded-3xl bg-surface-alt">
              <img
                src={craftImage}
                alt="Folded linen and wool on a workroom table with thread and scissors"
                className="h-full w-full object-cover"
              />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  </div>
);

export default AboutUs;
