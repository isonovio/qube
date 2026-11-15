import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { openDashboard } from "../controls/open-dashboard";

export default defineBackground(() => {
    browser.action.onClicked.addListener(() => { void openDashboard(); });
});
