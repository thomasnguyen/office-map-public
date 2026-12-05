// The bar on top of every view of the public preview (brief 39). It says what this is and where the real thing
// lives; the install link is the one loud thing on it.
import type { ReactNode } from 'react'
import { GUIDE_LINK, INSTALL_LINK } from '../preview'
import './preview.css'

export function PreviewBar() {
  return (
    <aside className="pvbar" data-testid="preview-bar" aria-label="About this preview">
      <p className="pvbar-text">
        <b>Preview with sample data.</b> The real Office Map runs inside Jira Service Management, on your requests.
      </p>
      <div className="pvbar-actions">
        <a className="pvbar-guide" href={GUIDE_LINK} target="_blank" rel="noopener">
          Setup guide
        </a>
        <a className="pvbar-install" href={INSTALL_LINK} target="_blank" rel="noopener">
          Install it on your site
        </a>
      </div>
    </aside>
  )
}

/**
 * Around the help center panel (the tour's step 4). Inside Jira Service Management the panel is two fields of the
 * help center's own request form; here it stands alone, so the page says whose form it belongs in.
 */
export function HelpCenterFrame({ children }: { children: ReactNode }) {
  return (
    <main className="pvform">
      <header className="pvform-head" data-testid="preview-form-head">
        <span className="pvform-crumb">Facilities help center</span>
        <h1>Report a maintenance issue</h1>
        <p>
          In the real app this map sits inside your help center's request form, and the spot is saved with the request. This preview shows the map's part of that form. Nothing is
          sent from here.
        </p>
      </header>
      {children}
    </main>
  )
}
