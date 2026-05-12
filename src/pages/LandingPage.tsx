import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView, type Variants } from 'framer-motion'
import {
  ArrowRight,
  TrendingDown,
  Shield,
  Zap,
  BarChart3,
  Share2,
  CheckCircle2,
  Star,
  DollarSign,
  Users,
  Clock,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'

// ─── animation variants ───────────────────────────────────────────────────────

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay, ease: 'easeOut' as const },
  }),
}

function FadeUp({ children, delay = 0, className = '' }: {
  children: React.ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  return (
    <motion.div
      ref={ref}
      custom={delay}
      variants={fadeUp}
      initial="hidden"
      animate={inView ? 'visible' : 'hidden'}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── sections ─────────────────────────────────────────────────────────────────

function HeroSection() {
  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-4 pt-24 pb-20 overflow-hidden">
      {/* Gradient bg */}
      <div className="absolute inset-0 animated-gradient" aria-hidden="true" />
      {/* Radial glow */}
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full bg-brand-600/20 blur-[120px] pointer-events-none"
        aria-hidden="true"
      />
      {/* Grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Badge variant="brand" dot className="mb-6 text-xs px-3 py-1">
            Free AI spend audit — takes 2 minutes
          </Badge>
        </motion.div>

        <motion.h1
          className="text-4xl sm:text-5xl md:text-7xl font-black text-white leading-[1.05] tracking-tight mb-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          You're Probably{' '}
          <span className="gradient-text">Overspending</span>
          <br />
          on AI Tools
        </motion.h1>

        <motion.p
          className="text-lg sm:text-xl text-surface-400 max-w-2xl mx-auto mb-10 leading-relaxed"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          Enter your current AI subscriptions and API spend. Get an instant audit
          showing exactly where you're wasting money and how to fix it.
        </motion.p>

        <motion.div
          className="flex flex-col sm:flex-row items-center justify-center gap-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <Link to="/audit">
            <Button
              size="xl"
              variant="primary"
              icon={<ArrowRight className="h-5 w-5" />}
              iconPosition="right"
              className="shadow-2xl shadow-brand-600/30"
            >
              Audit My Stack
            </Button>
          </Link>
          <a href="#how-it-works">
            <Button size="xl" variant="ghost">
              See how it works
            </Button>
          </a>
        </motion.div>

        {/* Social proof */}
        <motion.div
          className="flex items-center justify-center gap-6 mt-12 text-sm text-surface-500"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          {[
            { icon: Users, text: '1,200+ teams audited' },
            { icon: DollarSign, text: '$2.4M saved total' },
            { icon: Clock, text: '2 min setup' },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-1.5">
              <Icon className="h-4 w-4 text-brand-400" />
              <span>{text}</span>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

function ProblemSection() {
  const problems = [
    {
      stat: '63%',
      description: 'of startups pay for overlapping AI tools that serve the same purpose',
    },
    {
      stat: '$840',
      description: 'average monthly AI overspend per 10-person engineering team',
    },
    {
      stat: '78%',
      description: 'of teams have more seats than active users across their AI subscriptions',
    },
  ]

  return (
    <section className="py-20 px-4 bg-surface-950">
      <div className="max-w-6xl mx-auto">
        <FadeUp className="text-center mb-16">
          <Badge variant="warning" className="mb-4">The Problem</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            AI budgets are out of control
          </h2>
          <p className="text-surface-400 max-w-2xl mx-auto text-lg">
            Most startups adopted AI tools reactively, tool by tool, without a plan.
            The result: overlapping subscriptions, unused seats, and wrong plans.
          </p>
        </FadeUp>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {problems.map(({ stat, description }, i) => (
            <FadeUp key={stat} delay={i * 0.1}>
              <Card hover glass className="text-center">
                <div className="text-5xl font-black gradient-text mb-3">{stat}</div>
                <p className="text-surface-400 text-sm leading-relaxed">{description}</p>
              </Card>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorksSection() {
  const steps = [
    {
      step: '01',
      title: 'Enter your AI stack',
      description:
        'List your tools, plans, number of seats, and monthly spend. Takes about 2 minutes.',
      icon: <Zap className="h-6 w-6" />,
    },
    {
      step: '02',
      title: 'Get your audit report',
      description:
        'Our engine analyzes your stack against 6 business-logic rules and surfaces every saving opportunity.',
      icon: <BarChart3 className="h-6 w-6" />,
    },
    {
      step: '03',
      title: 'Save money immediately',
      description:
        'Follow specific, actionable recommendations. See exactly how much each change saves you monthly.',
      icon: <TrendingDown className="h-6 w-6" />,
    },
    {
      step: '04',
      title: 'Share the report',
      description:
        'Generate a shareable link to send to your CFO or leadership. No login required to view.',
      icon: <Share2 className="h-6 w-6" />,
    },
  ]

  return (
    <section id="how-it-works" className="py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <FadeUp className="text-center mb-16">
          <Badge variant="info" className="mb-4">How It Works</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Instant clarity in four steps
          </h2>
          <p className="text-surface-400 max-w-xl mx-auto text-lg">
            No integrations, no API keys, no complex setup. Just tell us what you're paying.
          </p>
        </FadeUp>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map(({ step, title, description, icon }, i) => (
            <FadeUp key={step} delay={i * 0.08}>
              <Card hover className="relative h-full">
                <div className="text-xs font-mono text-surface-600 mb-4">{step}</div>
                <div className="h-10 w-10 rounded-xl bg-brand-600/15 border border-brand-500/20 flex items-center justify-center text-brand-400 mb-4">
                  {icon}
                </div>
                <h3 className="font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-surface-400 leading-relaxed">{description}</p>
              </Card>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  )
}

function SavingsExamplesSection() {
  const examples = [
    {
      scenario: 'Solo developer',
      before: ['Cursor Business — $40/mo', 'GitHub Copilot Business — $19/mo'],
      after: ['Cursor Pro — $20/mo'],
      saving: '$39/mo saved',
      savingAmt: '$468/yr',
    },
    {
      scenario: '5-person startup',
      before: ['ChatGPT Team (5 seats) — $150/mo', 'Claude Pro (5 seats) — $100/mo'],
      after: ['ChatGPT Team (5 seats) — $150/mo'],
      saving: '$100/mo saved',
      savingAmt: '$1,200/yr',
    },
    {
      scenario: '15-person company',
      before: ['Enterprise plans across 4 tools — $2,100/mo'],
      after: ['Right-sized to Business plans + consolidated — $1,050/mo'],
      saving: '$1,050/mo saved',
      savingAmt: '$12,600/yr',
    },
  ]

  return (
    <section id="examples" className="py-20 px-4 bg-surface-950">
      <div className="max-w-6xl mx-auto">
        <FadeUp className="text-center mb-16">
          <Badge variant="success" className="mb-4">Real Savings</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            What teams typically save
          </h2>
        </FadeUp>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {examples.map(({ scenario, before, after, saving, savingAmt }, i) => (
            <FadeUp key={scenario} delay={i * 0.1}>
              <Card hover className="h-full">
                <div className="font-semibold text-white mb-4">{scenario}</div>

                <div className="space-y-1 mb-4">
                  <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Before</div>
                  {before.map((item) => (
                    <div key={item} className="flex items-start gap-2 text-sm text-surface-400">
                      <span className="text-red-400 mt-0.5 shrink-0">✕</span>
                      {item}
                    </div>
                  ))}
                </div>

                <div className="space-y-1 mb-4">
                  <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">After</div>
                  {after.map((item) => (
                    <div key={item} className="flex items-start gap-2 text-sm text-surface-400">
                      <CheckCircle2 className="h-4 w-4 text-green-400 mt-0.5 shrink-0" />
                      {item}
                    </div>
                  ))}
                </div>

                <div className="mt-auto pt-4 border-t border-surface-800 flex items-center justify-between">
                  <div className="text-green-400 font-bold text-lg">{saving}</div>
                  <div className="text-xs text-surface-500">{savingAmt}</div>
                </div>
              </Card>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  )
}

function FeaturesSection() {
  const features = [
    {
      icon: <TrendingDown className="h-5 w-5" />,
      title: 'Smart Recommendations',
      description: 'Business-logic rules detect the exact inefficiencies in your stack.',
    },
    {
      icon: <Shield className="h-5 w-5" />,
      title: 'No integration needed',
      description: 'No OAuth, no API keys, no account linking. Just enter what you pay.',
    },
    {
      icon: <BarChart3 className="h-5 w-5" />,
      title: 'Visual savings charts',
      description: 'Beautiful charts break down savings by tool and priority level.',
    },
    {
      icon: <Share2 className="h-5 w-5" />,
      title: 'Shareable reports',
      description: 'One-click shareable link. Perfect for CFO sign-off conversations.',
    },
    {
      icon: <Zap className="h-5 w-5" />,
      title: 'AI-powered summary',
      description: 'Get a 100-word personalized analysis generated by GPT-4o.',
    },
    {
      icon: <CheckCircle2 className="h-5 w-5" />,
      title: 'Audit score',
      description: 'A 0–100 optimization score so you know exactly where you stand.',
    },
  ]

  return (
    <section id="features" className="py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <FadeUp className="text-center mb-16">
          <Badge variant="brand" className="mb-4">Features</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Everything you need to optimize
          </h2>
        </FadeUp>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(({ icon, title, description }, i) => (
            <FadeUp key={title} delay={i * 0.07}>
              <Card hover glass className="flex gap-4 h-full">
                <div className="h-10 w-10 rounded-lg bg-brand-600/15 border border-brand-500/20 flex items-center justify-center text-brand-400 shrink-0">
                  {icon}
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">{title}</h3>
                  <p className="text-sm text-surface-400 leading-relaxed">{description}</p>
                </div>
              </Card>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  )
}

function TestimonialsSection() {
  const testimonials = [
    {
      quote:
        'We had Cursor, Copilot, and Windsurf running simultaneously for 8 devs. The audit showed us we were paying $640/mo for essentially the same feature set. Dropped two tools immediately.',
      author: 'Marcus Chen',
      role: 'CTO, Layerform',
      avatar: 'MC',
    },
    {
      quote:
        'I thought we were optimized. Turns out we had ChatGPT Team AND Claude Team for a 3-person content team. That\'s $180/mo down the drain. Fixed in 10 minutes.',
      author: 'Priya Nair',
      role: 'Head of Content, Draftly',
      avatar: 'PN',
    },
    {
      quote:
        'The shareable report was the killer feature. Sent the CFO a link instead of a 20-slide deck. Got approval to cut $2,100/year of AI spend same day.',
      author: 'Jake Morrison',
      role: 'Engineering Lead, Stackify',
      avatar: 'JM',
    },
  ]

  return (
    <section className="py-20 px-4 bg-surface-950">
      <div className="max-w-6xl mx-auto">
        <FadeUp className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Teams love finding hidden savings
          </h2>
        </FadeUp>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map(({ quote, author, role, avatar }, i) => (
            <FadeUp key={author} delay={i * 0.1}>
              <Card hover glass className="flex flex-col h-full">
                <div className="flex mb-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 text-yellow-400 fill-yellow-400" />
                  ))}
                </div>
                <p className="text-surface-300 text-sm leading-relaxed flex-1 mb-4">
                  "{quote}"
                </p>
                <div className="flex items-center gap-3 border-t border-surface-800 pt-4">
                  <div className="h-8 w-8 rounded-full bg-brand-600/30 border border-brand-500/30 flex items-center justify-center text-xs font-bold text-brand-300">
                    {avatar}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white">{author}</div>
                    <div className="text-xs text-surface-500">{role}</div>
                  </div>
                </div>
              </Card>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  )
}

function CtaSection() {
  return (
    <section className="py-24 px-4 relative overflow-hidden">
      <div
        className="absolute inset-0 bg-gradient-to-br from-brand-950/50 via-surface-950 to-surface-950"
        aria-hidden="true"
      />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[400px] w-[600px] rounded-full bg-brand-600/10 blur-[100px] pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-3xl mx-auto text-center">
        <FadeUp>
          <h2 className="text-4xl sm:text-5xl font-black text-white mb-6 leading-tight">
            Ready to stop <span className="gradient-text">overpaying</span>?
          </h2>
          <p className="text-lg text-surface-400 mb-10 max-w-xl mx-auto">
            Takes 2 minutes. No account required. Get your personalized savings report instantly.
          </p>
          <Link to="/audit">
            <Button
              size="xl"
              variant="primary"
              icon={<ArrowRight className="h-5 w-5" />}
              iconPosition="right"
              className="shadow-2xl shadow-brand-600/30"
            >
              Audit My Stack — It's Free
            </Button>
          </Link>
        </FadeUp>
      </div>
    </section>
  )
}

// ─── page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <main>
      <HeroSection />
      <ProblemSection />
      <HowItWorksSection />
      <SavingsExamplesSection />
      <FeaturesSection />
      <TestimonialsSection />
      <CtaSection />
    </main>
  )
}
