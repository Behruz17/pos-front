import { useState } from 'react'

type Product = { id: number; name: string; product_code: string | null }

type Props<P extends Product> = {
  /** Article typed in the field, or the chosen product's article */
  value: string
  /** The row already has a product: no suggestions */
  selected: boolean
  products: P[]
  onType: (code: string) => void
  onSelect: (product: P) => void
  className?: string
}

/**
 * Article (product code) field of a sale row: typing shows products with a matching article,
 * clicking one or pressing Enter picks it (an exact article match first).
 */
export const ProductCodeSearch = <P extends Product>({
  value,
  selected,
  products,
  onType,
  onSelect,
  className = 'w-full border rounded-lg px-3 py-2.5',
}: Props<P>) => {
  const [focused, setFocused] = useState(false)

  const q = value.trim().toLowerCase()
  const matches =
    selected || !q ? [] : products.filter((p) => (p.product_code || '').toLowerCase().includes(q))

  const pick = () => {
    const exact = matches.find((p) => (p.product_code || '').toLowerCase() === q)
    const product = exact || matches[0]
    if (product) onSelect(product)
  }

  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => onType(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && matches.length > 0) {
            e.preventDefault()
            pick()
          }
        }}
        placeholder="Артикул..."
        className={className}
      />
      {focused && matches.length > 0 && (
        <div className="absolute z-10 w-64 bg-white border border-gray-300 rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto">
          {matches.slice(0, 20).map((p) => (
            <div
              key={p.id}
              className="p-2 hover:bg-blue-100 cursor-pointer border-b last:border-b-0"
              onMouseDown={() => onSelect(p)}
            >
              <div className="text-xs text-gray-500 font-mono">{p.product_code}</div>
              <div className="font-medium">{p.name}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
