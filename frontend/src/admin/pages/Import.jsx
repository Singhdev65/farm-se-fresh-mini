import { useState } from "react";
import { Download, FileUp, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import api, { download, errorMessage } from "../api";
import { PageHeader, Card } from "../ui";
import { buttonClass } from "../styles";

const MAX_BYTES = 5 * 1024 * 1024;

export default function Import() {
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState({ allowPartial: false, createCategories: true });

  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    setResult(null);
    if (!f) return;
    if (f.size > MAX_BYTES) return toast.error("That file is over 5 MB. Split it into smaller files.");
    setFile(f);
    setText(await f.text());
  };

  const run = async (dryRun) => {
    setBusy(true);
    try {
      const res = await api.post("/admin/products/import", text, {
        headers: { "Content-Type": "text/csv" },
        params: { dryRun, allowPartial: options.allowPartial, createCategories: options.createCategories },
        validateStatus: (s) => s === 200 || s === 422,
      });
      setResult(res.data);
      if (res.data.written) toast.success("Import finished");
    } catch (err) {
      setResult(null);
      toast.error(errorMessage(err, "Import failed"));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = (includeArchived) =>
    download(`/admin/products/export?includeArchived=${includeArchived}`, `products-${new Date().toISOString().slice(0, 10)}.csv`).catch((e) =>
      toast.error(errorMessage(e))
    );

  return (
    <div>
      <PageHeader title="Import / export" subtitle="Add or update many products at once from a spreadsheet saved as CSV." />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5 space-y-5">
          <div>
            <h2 className="font-semibold text-gray-900 mb-1">Import products</h2>
            <p className="text-sm text-gray-500">
              Each row needs <b>sku</b>, <b>name</b>, <b>price</b> and <b>category</b>. A new SKU adds a product; an existing SKU updates the
              cells you filled in. Put several images or tags in one cell separated by <code>|</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className={`${buttonClass.secondary} cursor-pointer`}>
              <FileUp className="h-4 w-4" /> Choose CSV file
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={pick} />
            </label>
            {file && <span className="text-sm text-gray-600">{file.name} ({Math.ceil(file.size / 1024)} KB)</span>}
          </div>

          <div className="space-y-2 text-sm text-gray-700">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={options.createCategories} onChange={(e) => { setResult(null); setOptions({ ...options, createCategories: e.target.checked }); }} />
              Create categories that don't exist yet
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={options.allowPartial} onChange={(e) => { setResult(null); setOptions({ ...options, allowPartial: e.target.checked }); }} />
              Import the good rows even if some rows have errors
            </label>
          </div>

          <div className="flex gap-2">
            <button className={buttonClass.secondary} disabled={!text || busy} onClick={() => run(true)}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Check file
            </button>
            <button
              className={buttonClass.primary}
              disabled={!result?.dryRun || busy || (result.errors.length > 0 && !options.allowPartial)}
              onClick={() => run(false)}
            >
              Import {result?.dryRun ? `${result.toCreate + result.toUpdate} product(s)` : ""}
            </button>
          </div>
          <p className="text-xs text-gray-400">Check the file first. Nothing is saved until you press Import.</p>

          {result && (
            <div className={`rounded-xl border p-4 text-sm ${result.errors.length ? "border-amber-200 bg-amber-50" : "border-green-200 bg-green-50"}`}>
              <p className="flex items-center gap-2 font-semibold text-gray-900 mb-2">
                {result.errors.length ? <AlertCircle className="h-4 w-4 text-amber-600" /> : <CheckCircle2 className="h-4 w-4 text-green-600" />}
                {result.written ? "Imported" : result.dryRun ? "Check complete" : "Nothing was imported"}
              </p>
              <ul className="text-gray-700 space-y-0.5">
                <li>{result.rows} row(s) read</li>
                <li>{result.toCreate} new product(s){result.written ? " added" : ""}</li>
                <li>{result.toUpdate} existing product(s){result.written ? " updated" : " to update"}</li>
                {result.newCategories.length > 0 && <li>New categories: {result.newCategories.join(", ")}</li>}
                {result.errors.length > 0 && <li className="font-semibold text-amber-800">{result.errors.length} row(s) with errors{!options.allowPartial && !result.written ? ": fix them, or tick the box above to skip them" : ""}</li>}
              </ul>
              {result.errors.length > 0 && (
                <div className="mt-3 max-h-64 overflow-auto bg-white rounded-lg border border-amber-100">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 text-left text-gray-500"><tr><th className="px-3 py-1.5">Line</th><th className="px-3 py-1.5">SKU</th><th className="px-3 py-1.5">Problem</th></tr></thead>
                    <tbody>
                      {result.errors.map((e) => (
                        <tr key={e.line} className="border-t border-gray-50"><td className="px-3 py-1.5">{e.line}</td><td className="px-3 py-1.5">{e.sku}</td><td className="px-3 py-1.5">{e.message}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4 h-fit">
          <h2 className="font-semibold text-gray-900">Export and template</h2>
          <p className="text-sm text-gray-500">Export your catalog, edit it in a spreadsheet, then import it back to update prices and stock in bulk.</p>
          <button className={`${buttonClass.secondary} w-full`} onClick={() => exportCsv(false)}><Download className="h-4 w-4" /> Export products</button>
          <button className={`${buttonClass.secondary} w-full`} onClick={() => exportCsv(true)}><Download className="h-4 w-4" /> Export including archived</button>
          <button
            className={`${buttonClass.secondary} w-full`}
            onClick={() => download("/admin/products/import-template", "products-template.csv").catch((e) => toast.error(errorMessage(e)))}
          >
            <Download className="h-4 w-4" /> Download template
          </button>
        </Card>
      </div>
    </div>
  );
}
