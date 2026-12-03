import { P as getSessionUserId } from "./local-store-ZgH3fqua.js";
import { t as BrandScreen } from "./brand-screen-C3gTjsod.js";
import { useEffect, useState } from "react";
import { Navigate } from "@tanstack/react-router";
import { jsx } from "react/jsx-runtime";
//#region src/routes/index.tsx?tsr-split=component
function Home() {
	const [uid, setUid] = useState(void 0);
	useEffect(() => {
		setUid(getSessionUserId());
	}, []);
	if (uid === void 0) return /* @__PURE__ */ jsx(BrandScreen, { message: "Lighting the room…" });
	if (!uid) return /* @__PURE__ */ jsx(Navigate, { to: "/login" });
	return /* @__PURE__ */ jsx(Navigate, { to: "/discover" });
}
//#endregion
export { Home as component };
