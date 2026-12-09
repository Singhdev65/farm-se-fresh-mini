import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSite, usePrice } from "../../site/context";
import { PageHeader, Card, Badge } from "../ui";
import { buttonClass } from "../styles";
import api, { errorMessage } from "../api";

function Row({ label, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-6 py-3 border-b border-gray-50 last:border-0">
      <dt className="sm:w-48 shrink-0 text-xs font-semibold text-gray-500 uppercase tracking-wide pt-0.5">{label}</dt>
      <dd className="text-sm text-gray-900 flex-1">{children}</dd>
    </div>
  );
}

const PROVIDER_NAMES = { smtp: "SMTP", resend: "Resend", sendgrid: "SendGrid", postmark: "Postmark", log: "Not sending (printed to the server log)" };

function EmailCard() {
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    api.get("/admin/email").then((r) => setStatus(r.data)).catch((err) => toast.error(errorMessage(err, "Could not load email settings")));
  }, []);
  const sendTest = async () => {
    setSending(true);
    try {
      const r = await api.post("/admin/email/test");
      toast.success(r.data.message);
    } catch (err) {
      toast.error(errorMessage(err, "Test email failed"));
    } finally {
      setSending(false);
    }
  };
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold text-gray-900">Email</h2>
        <button type="button" className={buttonClass.secondary} onClick={sendTest} disabled={sending || !status}>
          {sending ? "Sending..." : "Send me a test email"}
        </button>
      </div>
      {status && (
        <dl>
          <Row label="Provider">
            <Badge color={status.provider === "log" ? "amber" : "green"}>{PROVIDER_NAMES[status.provider] || status.provider}</Badge>
          </Row>
          <Row label="From">{status.from || <span className="text-gray-500">Not set</span>}</Row>
          <Row label="Replies go to">{status.replyTo || <span className="text-gray-500">Not set</span>}</Row>
          {status.problems.length > 0 && (
            <Row label="Problems">
              <ul className="text-red-600 list-disc pl-4">{status.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </Row>
          )}
        </dl>
      )}
      <p className="text-xs text-gray-500 mt-3">The provider is set with EMAIL_* environment variables on the API server. Email wording is in the emails section of the store config.</p>
    </Card>
  );
}

// Read-only view of the store config. Changing it means editing the file on the server.
export default function Settings() {
  const site = useSite();
  const price = usePrice();
  const t = site.shipping;
  return (
    <div>
      <PageHeader title="Store settings" subtitle="These come from the store's config file. To change them, edit backend/store.config.json and restart the API." />
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-semibold text-gray-900 mb-2">Brand</h2>
          <dl>
            <Row label="Name">{site.name} ({site.shortName})</Row>
            <Row label="Tagline">{site.tagline}</Row>
            <Row label="Contact">{[site.contact.email, site.contact.phone, site.contact.address].filter(Boolean).join(" · ")}</Row>
            <Row label="Invoice seller">{site.legal?.name}<br /><span className="text-gray-500">{site.legal?.address}</span></Row>
            <Row label="Colours">
              <div className="flex gap-1">
                {["primary", "secondary"].flatMap((g) => [300, 500, 700, 900].map((s) => (
                  <span key={`${g}${s}`} title={`${g} ${s}`} className="w-6 h-6 rounded" style={{ background: site.theme?.[g]?.[s] }} />
                )))}
              </div>
            </Row>
          </dl>
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold text-gray-900 mb-2">Selling</h2>
          <dl>
            <Row label="Currency">{site.currency.code} ({site.currency.locale})</Row>
            <Row label="Shipping">
              <ul>{t.speeds.map((s) => <li key={s.id}>{s.label}: {price(s.price)} <span className="text-gray-500">({s.days})</span></li>)}</ul>
            </Row>
            <Row label="Free shipping">{t.freeShippingThreshold === null ? "Off" : `Over ${price(t.freeShippingThreshold)} on ${t.freeShippingSpeeds.join(", ")}`}</Row>
            <Row label="Payment methods">{site.checkout.paymentMethods.map((m) => <span key={m} className="mr-1"><Badge>{m.toUpperCase()}</Badge></span>)}</Row>
            <Row label="Card minimum">{price(site.checkout.cardMinimum)}</Row>
            <Row label="Tax">
              {site.tax.enabled
                ? `${site.tax.label} ${site.tax.mode === "inclusive" ? "included in prices" : "added at checkout"}, default ${site.tax.defaultRate}%${site.tax.registrationNumber ? ` · ${site.tax.registrationLabel} ${site.tax.registrationNumber}` : ""}`
                : "Off"}
            </Row>
            <Row label="Product options">{site.catalog.optionSuggestions.join(", ") || "None suggested"}</Row>
            <Row label="Product details">{site.catalog.attributeSuggestions.join(", ") || "None suggested"}</Row>
            <Row label="Features">
              {Object.entries(site.features).map(([k, on]) => (
                <span key={k} className="mr-1"><Badge color={on ? "green" : "gray"}>{k.replace(/([A-Z])/g, " $1").toLowerCase()}: {on ? "on" : "off"}</Badge></span>
              ))}
            </Row>
          </dl>
        </Card>
        <EmailCard />
      </div>
    </div>
  );
}
