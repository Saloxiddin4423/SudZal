import type { Config } from "tailwindcss";
export default { content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#10233f", navy: "#173b69", mist: "#eef4fb" }, boxShadow: { panel: "0 10px 30px rgba(18, 43, 74, .08)" } } }, plugins: [] } satisfies Config;
