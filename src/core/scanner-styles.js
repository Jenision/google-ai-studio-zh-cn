export const SCANNER_STYLES = `
  :host {
    all: initial;
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.58);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }
  .panel {
    width: min(860px, 100%);
    max-height: 85vh;
    background: #111827;
    color: #f3f4f6;
    border: 1px solid #374151;
    border-radius: 12px;
    box-shadow: 0 24px 48px rgba(0, 0, 0, 0.45);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    border-bottom: 1px solid #1f2937;
  }
  .title {
    font-size: 16px;
    font-weight: 600;
    margin: 0;
  }
  .summary {
    font-size: 12px;
    color: #9ca3af;
    margin-top: 2px;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 12px 18px;
    border-bottom: 1px solid #1f2937;
    background: #0f172a;
  }
  .search {
    flex: 1 1 200px;
    min-width: 160px;
    padding: 7px 10px;
    border-radius: 6px;
    border: 1px solid #374151;
    background: #1f2937;
    color: #f9fafb;
    font-size: 13px;
    outline: none;
  }
  .search:focus {
    border-color: #60a5fa;
  }
  .btn {
    padding: 7px 12px;
    border-radius: 6px;
    border: 1px solid #374151;
    background: #1f2937;
    color: #f3f4f6;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn:hover {
    background: #374151;
  }
  .btn.primary {
    background: #2563eb;
    border-color: #2563eb;
    color: #ffffff;
  }
  .btn.primary:hover {
    background: #1d4ed8;
  }
  .btn.active {
    background: #d97706;
    border-color: #d97706;
    color: #ffffff;
  }
  .list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 18px 16px;
  }
  .empty {
    text-align: center;
    color: #9ca3af;
    padding: 40px 12px;
    font-size: 13px;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr auto auto;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-bottom: 1px solid #1f2937;
    font-size: 13px;
  }
  .row:hover {
    background: rgba(255, 255, 255, 0.04);
  }
  .text {
    word-break: break-word;
    color: #e5e7eb;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .badge {
    font-size: 11px;
    padding: 2px 6px;
    border-radius: 999px;
    background: #1e293b;
    color: #93c5fd;
    border: 1px solid #334155;
  }
  .count {
    font-size: 11px;
    padding: 2px 6px;
    border-radius: 999px;
    background: #374151;
    color: #f9fafb;
  }
  .status {
    font-size: 12px;
    color: #34d399;
    padding: 0 18px 10px;
    min-height: 16px;
  }
`;
