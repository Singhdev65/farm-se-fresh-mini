import { Facebook, Twitter, Instagram, Youtube, Mail, Phone, MapPin, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import Logo from "../app/Logo";
import { useSite } from "../../site/context";

const SOCIAL_ICONS = { facebook: Facebook, twitter: Twitter, instagram: Instagram, youtube: Youtube };

const Footer = () => {
  const [email, setEmail] = useState("");
  const site = useSite();

  const handleSubscribe = (e) => {
    e.preventDefault();
    setEmail("");
    alert("Thanks for subscribing!");
  };

  const footerLinks = {
    Shop: [
      { label: "All Products", path: "/products" },
      ...site.featuredCategories.slice(0, 4).map((c) => ({
        label: c.name,
        path: `/products?category=${encodeURIComponent(c.name)}`,
      })),
    ],
    Account: [
      { label: "My Profile", path: "/profile" },
      { label: "My Orders", path: "/orders" },
      { label: "Cart", path: "/cart" },
      { label: "Sign In", path: "/login" },
      { label: "Register", path: "/register" },
    ],
    Company: [
      { label: "About Us", path: "/" },
      { label: "Contact Us", path: "/" },
      { label: "Privacy Policy", path: "/" },
      { label: "Terms of Service", path: "/" },
      { label: "FAQ", path: "/" },
    ],
  };

  return (
    <footer className="bg-gray-900 text-gray-300">
      {/* Main Footer */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-4">
              <Logo dark />
            </Link>
            <p className="text-sm text-gray-400 leading-relaxed mb-6 max-w-sm">
              {site.copy.footerAbout || site.description}
            </p>

            {/* Newsletter */}
            <p className="text-sm font-semibold text-gray-200 mb-3">{site.copy.newsletterPrompt || "Get offers in your inbox"}</p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
                className="flex-1 px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-primary-700 hover:bg-primary-600 text-white rounded-lg transition-colors flex items-center gap-1 text-sm font-medium"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Social Icons */}
            <div className="flex gap-3 mt-6">
              {Object.entries(site.social || {})
                .filter(([key, href]) => href && SOCIAL_ICONS[key])
                .map(([key, href]) => [SOCIAL_ICONS[key], href, key])
                .map(([Icon, href, key]) => (
                <a
                  key={key}
                  href={href}
                  aria-label={key}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-lg bg-gray-800 hover:bg-primary-700 flex items-center justify-center transition-colors group"
                >
                  <Icon className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors" />
                </a>
              ))}
            </div>
          </div>

          {/* Link Columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{title}</h3>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.path}
                      className="text-sm text-gray-400 hover:text-primary-400 transition-colors hover:translate-x-1 inline-block transition-transform duration-200"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Contact Bar */}
        <div className="mt-12 pt-8 border-t border-gray-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: Phone, label: site.contact.phone },
            { icon: Mail, label: site.contact.email },
            { icon: MapPin, label: site.contact.address },
          ].filter((c) => c.label).map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-3 text-sm text-gray-400">
              <div className="w-8 h-8 rounded-lg bg-gray-800 flex items-center justify-center flex-shrink-0">
                <Icon className="h-4 w-4 text-primary-500" />
              </div>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-xs text-gray-500">© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
          {/* Text badges instead of full-size card logos from another site: no extra downloads,
              and only the payment methods this store actually takes. */}
          <div className="flex items-center gap-2 text-[11px] font-semibold text-gray-400">
            {(site.checkout?.paymentMethods || []).map((m) => (
              <span key={m} className="px-2 py-0.5 rounded border border-gray-700">
                {{ card: "Visa · Mastercard", upi: "UPI", cod: "Cash on delivery" }[m] || m}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
