const spinButton = document.getElementById("spinButton");
const surpriseButton = document.getElementById("surpriseButton");

async function getJudgment(surprise = false) {

  const court = document.getElementById("court").value;
  const category = document.getElementById("category").value;
  const period = document.getElementById("period").value;

  const result = document.getElementById("result");
  const loading = document.getElementById("loading");

  result.classList.add("hidden");
  loading.classList.remove("hidden");

  try {

    const params = new URLSearchParams({
      court,
      category,
      period,
      surprise: surprise ? "true" : "false"
    });

    const response = await fetch(
      `/api/judgment?${params.toString()}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Something went wrong."
      );
    }

    document.getElementById("title").textContent =
      data.title;

    document.getElementById("courtResult").textContent =
      data.court;

    document.getElementById("date").textContent =
      data.date;

    document.getElementById("snippet").textContent =
      data.snippet;

    const caseLink =
      document.getElementById("caseLink");

    caseLink.href = data.url;

    result.classList.remove("hidden");

  } catch (error) {

    alert(error.message);

  } finally {

    loading.classList.add("hidden");

  }
}


// Normal roulette
spinButton.addEventListener("click", () => {
  getJudgment(false);
});


// Surprise Me
surpriseButton.addEventListener("click", () => {
  getJudgment(true);
});