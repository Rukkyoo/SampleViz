import { NavLink } from "react-router";
import { AccountButton } from "./account-button";

const links = [
    { to: "/", label: "Home" },
    { to: "/create", label: "Create" },
    { to: "/my-viz", label: "My Viz" },
];

export function Navbar() {
    return (
        <header className="border-b border-slate-800/70 bg-slate-950/95 sticky top-0 z-40 backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
                <NavLink to="/" className="flex items-center gap-3 rounded-lg text-slate-100 transition-[scale] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400">
                    <div>
                        <p className="text-lg font-semibold min-[360px]:whitespace-nowrap sm:text-2xl">SAMPLE<span className="text-green-500">VIZ</span></p>
                        <p className="hidden text-xs text-slate-400 sm:block">Music Sample Relationship Visualizer</p>
                    </div>
                </NavLink>

                <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
                    {/* On phones the logo is the Home link, which leaves room for the account button. */}
                    {links.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            end
                            className={({ isActive }) =>
                                `${link.to === "/" ? "hidden sm:block" : ""} whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 sm:px-4 ${isActive
                                    ? "bg-cyan-500 text-slate-950 hover:bg-cyan-300"
                                    : "text-slate-300 hover:bg-slate-800 hover:text-slate-50"
                                }`
                            }
                        >
                            {link.label}
                        </NavLink>
                    ))}
                    <AccountButton />
                </nav>
            </div>
        </header>
    );
}
