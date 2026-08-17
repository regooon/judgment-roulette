/* =================================
   JUDGMENT ROULETTE
================================= */

const spinButton =
    document.getElementById("spinButton");

const surpriseButton =
    document.getElementById("surpriseButton");


spinButton.addEventListener("click", async () => {

    await getJudgment();

});


/* =================================
   GET JUDGMENT
================================= */

async function getJudgment() {

    const court =
        document.getElementById("court").value;

    const category =
        document.getElementById("category").value;

    const period =
        document.getElementById("period").value;


    const result =
        document.getElementById("result");

    const loading =
        document.getElementById("loading");


    result.classList.add("hidden");

    loading.classList.remove("hidden");

    spinButton.disabled = true;


    try {

        const params =
            new URLSearchParams({

                court: court,

                category: category,

                period: period

            });


        const response =
            await fetch(
                `/api/judgment?${params.toString()}`
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.error ||
                "Something went wrong."
            );

        }


        document.getElementById("title")
            .textContent =
            data.title || "Unknown Judgment";


        document.getElementById("courtResult")
            .textContent =
            data.court || "Court unavailable";


        document.getElementById("date")
            .textContent =
            data.date || "Date unavailable";


        document.getElementById("snippet")
            .textContent =
            data.snippet ||
            "No description available.";


        const caseLink =
            document.getElementById("caseLink");


        caseLink.href =
            data.url || "#";


        result.classList.remove("hidden");


    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Something went wrong."
        );


    } finally {

        loading.classList.add("hidden");

        spinButton.disabled = false;

    }

}


/* =================================
   SURPRISE ME
================================= */

surpriseButton.addEventListener(
    "click",
    async () => {

        /*
         * Reset all filters to "any"
         * and then roll the roulette.
         */

        document.getElementById("court").value =
            "any";

        document.getElementById("category").value =
            "any";

        document.getElementById("period").value =
            "any";


        await getJudgment();

    }
);


/* =================================
   DARK / LIGHT MODE
================================= */

const lightMode =
    document.getElementById("lightMode");

const darkMode =
    document.getElementById("darkMode");


function setTheme(theme) {

    if (theme === "dark") {

        document.body.classList.add(
            "dark-mode"
        );


        darkMode.classList.add("active");

        lightMode.classList.remove(
            "active"
        );

    } else {

        document.body.classList.remove(
            "dark-mode"
        );


        lightMode.classList.add(
            "active"
        );

        darkMode.classList.remove(
            "active"
        );

    }


    /*
     * Remember the user's choice.
     */

    localStorage.setItem(
        "judgmentRouletteTheme",
        theme
    );

}


/* LIGHT */

lightMode.addEventListener(
    "click",
    () => {

        setTheme("light");

    }
);


/* DARK */

darkMode.addEventListener(
    "click",
    () => {

        setTheme("dark");

    }
);


/* =================================
   LOAD SAVED THEME
================================= */

const savedTheme =
    localStorage.getItem(
        "judgmentRouletteTheme"
    );


if (savedTheme === "dark") {

    setTheme("dark");

} else {

    setTheme("light");

}