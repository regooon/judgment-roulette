const spinButton = document.getElementById("spinButton");

spinButton.addEventListener("click", async () => {

  const court = document.getElementById("court").value;
  const category = document.getElementById("category").value;
  const period = document.getElementById("period").value;

  const result = document.getElementById("result");
  const loading = document.getElementById("loading");

  result.classList.add("hidden");
  loading.classList.remove("hidden");

  try {

    const response = await fetch(
      `/api/judgment?court=${court}&category=${category}&period=${period}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }

    document.getElementById("title").textContent = data.title;
    document.getElementById("courtResult").textContent = data.court;
    document.getElementById("date").textContent = data.date;
    document.getElementById("snippet").textContent = data.snippet;

    const caseLink = document.getElementById("caseLink");
    caseLink.href = data.url;

    result.classList.remove("hidden");

  } catch (error) {

    alert(error.message);

  } finally {

    loading.classList.add("hidden");

  }

});