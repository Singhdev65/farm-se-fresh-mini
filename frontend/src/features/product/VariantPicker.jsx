/** One row of buttons per option (Size, Colour...). Values with no stock are struck through. */
export default function VariantPicker({ options, chosen, isAvailable, onChoose }) {
  return options.map((o, index) => (
    <div key={o.name} className="mb-5">
      <p className="text-sm font-semibold text-gray-700 mb-2">
        {o.name}
        {chosen(o.name) ? <span className="font-normal text-gray-500">: {chosen(o.name)}</span> : null}
      </p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={o.name}>
        {o.values.map((value) => {
          const active = chosen(o.name) === value;
          const available = isAvailable(index, value);
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={available ? value : `${value} (out of stock)`}
              onClick={() => onChoose(o.name, value)}
              className={`min-w-[3rem] px-4 py-2 rounded-xl border-2 text-sm font-semibold transition-all ${active ? "border-primary-700 bg-primary-50 text-primary-800" : "border-gray-200 text-gray-700 hover:border-gray-300"} ${available ? "" : "opacity-40 line-through"}`}
            >
              {value}
            </button>
          );
        })}
      </div>
    </div>
  ));
}
