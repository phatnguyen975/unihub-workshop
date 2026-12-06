async (page) => {
    const assert = (ok, message) => {
        if (!ok) throw new Error(message);
    };
    const base = "http://127.0.0.1:4182/index.html";
    const go = async (hash = "#/tickets") => {
        await page.goto(`${base}?run=${Date.now()}${hash}`);
        await page.waitForTimeout(700);
    };
    const scenario = async (key) => {
        await page.selectOption("#scenario", key);
        await page.waitForTimeout(900);
    };
    const selectTab = async (tab) => {
        await page.getByRole("tab", { name: new RegExp(`^${tab}`, "i") }).click();
        await page.waitForTimeout(150);
    };

    await page.setViewportSize({ width: 1440, height: 900 });
    await go();

    // WT-01: default Upcoming tab, ordered soonest first, statuses visible.
    assert(
        (await page.getByRole("tab", { name: /Upcoming/ }).getAttribute(
            "aria-selected",
        )) === "true",
        "Upcoming must be the default tab",
    );
    const firstUpcoming = await page
        .locator("#panel-upcoming .ticket-card h2")
        .first()
        .textContent();
    assert(
        firstUpcoming?.includes("Career Sprint 101"),
        "Upcoming must be ordered soonest first",
    );
    assert(
        (await page.locator("#panel-upcoming .ticket-card").count()) === 3,
        "First page must contain three upcoming items",
    );

    // WT-12: load more appends without duplicates, then tab state is retained.
    await page.getByRole("button", { name: /Load more/ }).click();
    await page.waitForTimeout(150);
    const hrefs = await page
        .locator("#panel-upcoming .ticket-card")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    assert(hrefs.length === 5, "Load more must append the remaining items");
    assert(new Set(hrefs).size === hrefs.length, "Items must not duplicate");

    await selectTab("Past");
    assert(
        (await page.locator("#panel-past .ticket-card").count()) === 2,
        "Past must contain the ended registrations",
    );
    assert(
        (await page.locator("#panel-past .ticket-card").first().textContent())
            ?.includes("Docker Fundamentals"),
        "Past must be ordered most recently ended first",
    );

    // WT-05: confirmed upcoming detail shows an inline QR and a download.
    await go("#/tickets/reg-free-confirmed");
    assert(
        (await page.locator(".qr-frame svg").count()) === 1,
        "Confirmed upcoming ticket must render the QR inline",
    );
    assert(
        (await page.getByRole("button", { name: /Download QR/ }).count()) === 1,
        "Confirmed upcoming ticket must offer download",
    );
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download QR/ }).click();
    const download = await downloadPromise;
    assert(
        download.suggestedFilename() ===
            "unihub-ticket-reg-free-confirmed.png",
        "Download must use a deterministic PNG filename",
    );
    assert(
        (await page.locator("#toast").textContent())?.includes("downloaded"),
        "Download success must be announced",
    );

    // WT-06/07/08: non-ticket states keep facts but expose no QR.
    const noQr = async (id, expectedText) => {
        await go(`#/tickets/${id}`);
        assert(
            (await page.locator(".qr-frame").count()) === 0,
            `${id} must not render a QR`,
        );
        assert(
            (await page.locator("[data-download]").count()) === 0,
            `${id} must not offer download`,
        );
        const text = await page.locator("#main").textContent();
        assert(text?.includes(expectedText), `${id} must explain: ${expectedText}`);
    };
    await noQr("reg-pending", "Waiting for payment confirmation");
    await noQr("reg-canceled", "Registration canceled");
    await noQr("reg-failed", "Registration did not complete");
    await noQr("reg-past-confirmed", "This workshop has ended");

    // WT-09: unknown and foreign identifiers share the unavailable outcome.
    for (const id of ["reg-other-student", "does-not-exist"]) {
        await go(`#/tickets/${id}`);
        assert(
            (await page.getByRole("heading", { name: "Registration unavailable" })
                .count()) === 1,
            `${id} must produce the unavailable state`,
        );
    }

    // WT-02/03: tab keyboard operation and empty states.
    await go();
    await selectTab("Upcoming");
    await page.getByRole("tab", { name: /Upcoming/ }).focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(100);
    assert(
        (await page.getByRole("tab", { name: /Past/ }).getAttribute(
            "aria-selected",
        )) === "true",
        "Arrow key must move the active tab",
    );
    await scenario("empty");
    assert(
        (await page.getByRole("heading", { name: "No registrations yet" })
            .count()) === 1,
        "Empty wallet must explain the empty state",
    );
    await scenario("empty-upcoming");
    assert(
        (await page.getByRole("heading", { name: "No upcoming tickets" })
            .count()) === 1,
        "Empty Upcoming must offer Discover guidance",
    );

    // WT-11: retry recovers, offline explains the limitation, session returns.
    await scenario("error");
    await page.getByRole("button", { name: "Try again" }).click();
    await page.waitForTimeout(900);
    assert(
        (await page.getByRole("tab", { name: /Upcoming/ }).count()) === 1,
        "Retry must reload the wallet",
    );
    await scenario("offline");
    assert(
        (await page.getByRole("heading", { name: /offline/i }).count()) === 1,
        "Offline must explain that no offline copy is kept",
    );
    await scenario("session-expired");
    await page.getByRole("button", { name: "Sign in again" }).click();
    await page.waitForTimeout(200);
    assert(
        page.url().endsWith("#/tickets") &&
            (await page.getByRole("tab", { name: /Upcoming/ }).count()) === 1,
        "Sign-in must return to the validated wallet destination",
    );

    // WT-13: no page-level horizontal overflow at required widths.
    for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await go("#/tickets/reg-long-title");
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
        );
        assert(overflow <= 0, `No horizontal overflow at ${width}px (${overflow})`);
    }

    // WT-13: Vietnamese + dark keeps the wallet usable.
    await page.setViewportSize({ width: 1440, height: 900 });
    await go();
    await page.locator("#locale").click();
    await page.locator("[data-lang=vi]").click();
    await page.locator("#theme").click();
    await page.waitForTimeout(150);
    assert(
        (await page.locator("html").getAttribute("lang")) === "vi",
        "Locale must switch to Vietnamese",
    );
    assert(
        (await page.locator("html").getAttribute("data-theme")) === "dark",
        "Theme must switch to dark",
    );
    assert(
        (await page.getByRole("heading", { name: "Vé của tôi" }).count()) === 1,
        "Vietnamese wallet heading must render",
    );

    // Role guard: non-students never receive wallet data.
    await page.selectOption("#role", "ORGANIZER");
    await page.waitForTimeout(200);
    assert(
        (await page.locator("#main .state-panel h2").count()) === 1 &&
            (await page.locator("#main .ticket-card").count()) === 0,
        "Organizer must see the student-only guard without wallet data",
    );

    return "web-ticket-wallet prototype checks passed";
}
