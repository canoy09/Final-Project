import { STOCK_LABEL } from '../format.js'

export default function StockBadge({ status }) {
  return <span className={`md-badge md-badge-${status}`}>{STOCK_LABEL[status]}</span>
}
