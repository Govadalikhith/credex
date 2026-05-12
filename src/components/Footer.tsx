import { Link } from 'react-router-dom'
import { Zap } from 'lucide-react'

const FOOTER_LINKS = {
  Product: [
    { label: 'Audit My Stack', href: '/audit' },
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Savings examples', href: '/#examples' },
  ],
  Company: [
    { label: 'About', href: '#' },
    { label: 'Blog', href: '#' },
    { label: 'Contact', href: '#' },
  ],
  Legal: [
    { label: 'Privacy Policy', href: '#' },
    { label: 'Terms of Service', href: '#' },
  ],
}

export function Footer() {
  return (
    <footer className="border-t border-surface-800 bg-surface-950 mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link to="/" className="flex items-center gap-2 mb-4" aria-label="AI Spend Audit home">
              <div className="h-8 w-8 rounded-lg bg-brand-600 flex items-center justify-center">
                <Zap className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <span className="font-bold text-white text-sm">AI Spend Audit</span>
            </Link>
            <p className="text-sm text-surface-400 max-w-[200px] leading-relaxed">
              Stop overpaying for AI tools. Audit, optimize, save.
            </p>
            <div className="flex items-center gap-3 mt-4">
              {/* Social links removed as brand icons are not in Lucide */}
            </div>
          </div>

          {/* Links */}
          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-xs font-semibold text-surface-300 uppercase tracking-wider mb-3">
                {title}
              </h3>
              <ul className="flex flex-col gap-2">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className="text-sm text-surface-400 hover:text-white transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-surface-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-sm text-surface-500">
            © {new Date().getFullYear()} AI Spend Audit. All rights reserved.
          </p>
          <p className="text-sm text-surface-500">
            Built for startups who value every dollar.
          </p>
        </div>
      </div>
    </footer>
  )
}
