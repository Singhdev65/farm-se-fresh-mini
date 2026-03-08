import { Leaf, Facebook, Twitter, Instagram, Youtube, Mail, Phone, MapPin, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";

const Footer = () => {
  const [email, setEmail] = useState("");

  const handleSubscribe = (e) => {
    e.preventDefault();
    setEmail("");
    alert("Thanks for subscribing! 🌿");
  };

  const footerLinks = {
    Shop: [
      { label: "All Products", path: "/products" },
      { label: "Fresh Vegetables", path: "/products?category=vegetables" },
      { label: "Organic Fruits", path: "/products?category=fruits" },
      { label: "Dairy & Eggs", path: "/products?category=dairy" },
      { label: "Best Sellers", path: "/products" },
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
              <div className="bg-primary-700 rounded-lg p-1.5">
                <Leaf className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-display font-bold text-white">
                Farm<span className="text-primary-500">Fresh</span>
              </span>
            </Link>
            <p className="text-sm text-gray-400 leading-relaxed mb-6 max-w-sm">
              From our farms directly to your table. We deliver the freshest organic produce,
              dairy, and groceries with a commitment to quality and sustainability.
            </p>

            {/* Newsletter */}
            <p className="text-sm font-semibold text-gray-200 mb-3">Get seasonal offers in your inbox</p>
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
              {[
                { icon: Facebook, href: "#" },
                { icon: Twitter, href: "#" },
                { icon: Instagram, href: "#" },
                { icon: Youtube, href: "#" },
              ].map(({ icon: Icon, href }, i) => (
                <a
                  key={i}
                  href={href}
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
            { icon: Phone, label: "+1 (800) 123-4567" },
            { icon: Mail, label: "support@farmfresh.com" },
            { icon: MapPin, label: "123 Farm Lane, Green Valley" },
          ].map(({ icon: Icon, label }) => (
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
          <p className="text-xs text-gray-500">© {new Date().getFullYear()} FarmFresh. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Visa_Inc._logo.svg/2560px-Visa_Inc._logo.svg.png" alt="Visa" className="h-5 opacity-50" />
            <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Mastercard-logo.svg/1280px-Mastercard-logo.svg.png" alt="Mastercard" className="h-5 opacity-50" />
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
