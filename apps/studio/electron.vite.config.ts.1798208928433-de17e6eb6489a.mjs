import "node:module";
import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import { version } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// electron.vite.config.ts
var electron_vite_config_default = defineConfig({
	main: {
		define: { BUILD_VITE_VERSION: JSON.stringify(version) },
		build: { externalizeDeps: { exclude: [
			"@ytd/shared",
			"effect",
			"@t3-oss/env-core",
			"zod"
		] } }
	},
	preload: { build: { externalizeDeps: { exclude: [
		"@ytd/shared",
		"effect",
		"@t3-oss/env-core",
		"zod"
	] } } },
	renderer: {
		resolve: { alias: { "@": resolve("src/renderer/src") } },
		plugins: [react(), tailwindcss()]
	}
});
export { electron_vite_config_default as default };

//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZWxlY3Ryb24udml0ZS5jb25maWcuanMiLCJuYW1lcyI6WyJ2aXRlVmVyc2lvbiJdLCJzb3VyY2VzIjpbIkM6L1VzZXJzL21pY2xlYWwvQ29kZS9zYW5kYm94L3l0LWRscC1hcHAvYXBwcy9zdHVkaW8vZWxlY3Ryb24udml0ZS5jb25maWcudHMiXSwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0IHsgcmVzb2x2ZSB9IGZyb20gXCJub2RlOnBhdGhcIjtcclxuaW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSBcImVsZWN0cm9uLXZpdGVcIjtcclxuaW1wb3J0IHsgdmVyc2lvbiBhcyB2aXRlVmVyc2lvbiB9IGZyb20gXCJ2aXRlXCI7XHJcbmltcG9ydCByZWFjdCBmcm9tIFwiQHZpdGVqcy9wbHVnaW4tcmVhY3RcIjtcclxuaW1wb3J0IHRhaWx3aW5kY3NzIGZyb20gXCJAdGFpbHdpbmRjc3Mvdml0ZVwiO1xyXG5cclxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKHtcclxuICBtYWluOiB7XHJcbiAgICBkZWZpbmU6IHtcclxuICAgICAgQlVJTERfVklURV9WRVJTSU9OOiBKU09OLnN0cmluZ2lmeSh2aXRlVmVyc2lvbiksXHJcbiAgICB9LFxyXG4gICAgYnVpbGQ6IHtcclxuICAgICAgZXh0ZXJuYWxpemVEZXBzOiB7XHJcbiAgICAgICAgZXhjbHVkZTogW1wiQHl0ZC9zaGFyZWRcIiwgXCJlZmZlY3RcIiwgXCJAdDMtb3NzL2Vudi1jb3JlXCIsIFwiem9kXCJdLFxyXG4gICAgICB9LFxyXG4gICAgfSxcclxuICB9LFxyXG4gIHByZWxvYWQ6IHtcclxuICAgIGJ1aWxkOiB7XHJcbiAgICAgIGV4dGVybmFsaXplRGVwczoge1xyXG4gICAgICAgIGV4Y2x1ZGU6IFtcIkB5dGQvc2hhcmVkXCIsIFwiZWZmZWN0XCIsIFwiQHQzLW9zcy9lbnYtY29yZVwiLCBcInpvZFwiXSxcclxuICAgICAgICB9LFxyXG4gICAgfSxcclxuICB9LFxyXG4gIHJlbmRlcmVyOiB7XHJcbiAgICByZXNvbHZlOiB7XHJcbiAgICAgIGFsaWFzOiB7XHJcbiAgICAgICAgXCJAXCI6IHJlc29sdmUoXCJzcmMvcmVuZGVyZXIvc3JjXCIpLFxyXG4gICAgICB9LFxyXG4gICAgfSxcclxuICAgIHBsdWdpbnM6IFtyZWFjdCgpLCB0YWlsd2luZGNzcygpXSxcclxuICB9LFxyXG59KTtcclxuIl0sIm1hcHBpbmdzIjoiOzs7Ozs7O0FBTUEsSUFBQSwrQkFBZSxhQUFhO0NBQzFCLE1BQU07RUFDSixRQUFRLEVBQ04sb0JBQW9CLEtBQUssVUFBVUEsT0FBVyxFQUNoRDtFQUNBLE9BQU8sRUFDTCxpQkFBaUIsRUFDZixTQUFTO0dBQUM7R0FBZTtHQUFVO0dBQW9CO0VBQUssRUFDOUQsRUFDRjtDQUNGO0NBQ0EsU0FBUyxFQUNQLE9BQU8sRUFDTCxpQkFBaUIsRUFDZixTQUFTO0VBQUM7RUFBZTtFQUFVO0VBQW9CO0NBQUssRUFDNUQsRUFDSixFQUNGO0NBQ0EsVUFBVTtFQUNSLFNBQVMsRUFDUCxPQUFPLEVBQ0wsS0FBSyxRQUFRLGtCQUFrQixFQUNqQyxFQUNGO0VBQ0EsU0FBUyxDQUFDLE1BQU0sR0FBRyxZQUFZLENBQUM7Q0FDbEM7QUFDRixDQUFDIn0=