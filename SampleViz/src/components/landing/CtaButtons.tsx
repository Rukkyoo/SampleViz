import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { ctas } from "../../data/landing";

export function CtaButtons() {
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Link to={ctas.primary.to} className="sv-cta">
                {ctas.primary.label}
                <ArrowRight className="sv-cta__arrow" aria-hidden="true" size={18} />
            </Link>
            <Link to={ctas.secondary.to} className="sv-btn-secondary">
                {ctas.secondary.label}
            </Link>
        </div>
    );
}
