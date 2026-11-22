import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";

import { openDashboard } from "#src/app/controls/library/open-dashboard.ts";

export default defineBackground(() => {
    browser.action.onClicked.addListener(() => {
        void openDashboard();
    });
});
