const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

menuToggle.addEventListener("click", () => {
  navLinks.classList.toggle("show");
});

const Api_Url =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=AIzaSyAUSX6qmSmpHRXC2djO2Ei_XUEIv1FnD4s";

async function getApiResponse(symptoms, description, age) {
  try {
    const prompt = `
    - he/she has these symptoms: ${symptoms}
    - Problem description: ${description}
    - Age of Patient is: ${age}
    Give only the treatment suggestions in easy words and short bullet points but complete the point so that patient can understand 
    and after the sentence completes start next sentence from next line with bullet point.
    End with 'Doctor consultation: Yes/No' in bold. 
    Suggest correct medicine according to age 
    do not use any kind of emogies, special character in the response`;

    const response = await fetch(Api_Url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
    });

    // const response = await fetch("http://localhost:5000/api/gemini", {
    //   method: "POST",
    //   headers: { "Content-Type": "application/json" },
    //   body:  JSON.stringify({ symptoms, description, age }),
    // });


    const data = await response.json();
    let text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "No response from AI.";

    text = text
      .replace(/\*/g, "")
      .split(/\n/)
      .filter((line) => line.trim() !== "")
      .map((line) => `<li>${line.trim()}</li>`)
      .join("");

    return `<ul>${text}</ul>`;
  } catch (error) {
    console.error(error);
    return "<p>⚠️ Error: Unable to fetch AI response.</p>";
  }
}

document
  .getElementById("problemForm")
  .addEventListener("submit", async function (e) {
    e.preventDefault();

    const problemData = {
      name: document.getElementById("name").value,
      age: document.getElementById("age").value,
      gender: document.getElementById("gender").value,
      location: document.getElementById("location").value,
      contact: document.getElementById("contact").value,
      symptoms: document.getElementById("symptoms").value,
      description: document.getElementById("description").value,
      report:
        document.getElementById("report").value.split("\\").pop() ||
        "Not uploaded",
    };

    let problems = JSON.parse(localStorage.getItem("problems")) || [];
    problems.push(problemData);
    localStorage.setItem("problems", JSON.stringify(problems));

    document.getElementById("successMessage").classList.remove("hidden");

    document.getElementById("problemForm").reset();

    const aiBox = document.getElementById("aiResponseBox");
    aiBox.classList.remove("hidden");
    aiBox.innerHTML = `<h3>AI Doctor's Suggestion</h3><p>⏳ Analyzing your symptoms...</p>`;

    const aiReply = await getApiResponse(
      problemData.symptoms,
      problemData.description,
      problemData.age
    );
    // console.log(aiReply);

    aiBox.innerHTML = `<h3>AI Doctor's Suggestion</h3>
      <h5>Hello ${problemData.name},</h5>
      <p>${aiReply}</p>`;

    aiBox.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

    loadNearbyPlaces(problemData.location);

    document.getElementById("problemForm").reset();
  });

// === MAP + Overpass API Integration ===
async function loadNearbyPlaces(locationName) {
  try {
    // 1. Geocode location name to coordinates (using Nominatim)
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
        locationName
      )}`
    );

    const geoData = await geoRes.json();

    if (!geoData.length) {
      alert(
        `⚠️ Sorry, we couldn't find "${locationName}". Try entering district/city name only.`
      );
      return;
    }

    const lat = geoData[0].lat;
    const lon = geoData[0].lon;

    // 2. Show map
    document.getElementById("mapSection").classList.remove("hidden");

    const map = L.map("map").setView([lat, lon], 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    // Add marker for user location
    L.marker([lat, lon]).addTo(map).bindPopup("📍 Your Location").openPopup();

    // 3. Fetch nearby hospitals, clinics, pharmacies (5km radius)
    // const query = `
    //   [out:json];
    //   (
    //     node["amenity"="hospital"](around:5000,${lat},${lon});
    //     node["amenity"="clinic"](around:5000,${lat},${lon});
    //     node["amenity"="pharmacy"](around:5000,${lat},${lon});
    //   );
    //   out;
    // `;

    const query = `
[out:json];
(
  node["amenity"="hospital"](around:5000,${lat},${lon});
  way["amenity"="hospital"](around:5000,${lat},${lon});
  relation["amenity"="hospital"](around:5000,${lat},${lon});

  node["amenity"="clinic"](around:5000,${lat},${lon});
  way["amenity"="clinic"](around:5000,${lat},${lon});
  relation["amenity"="clinic"](around:5000,${lat},${lon});

  node["amenity"="pharmacy"](around:5000,${lat},${lon});
  way["amenity"="pharmacy"](around:5000,${lat},${lon});
  relation["amenity"="pharmacy"](around:5000,${lat},${lon});
);
out center;
`;

    const overpassRes = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: query,
    });
    const overpassData = await overpassRes.json();

    let placesHTML = "<ul>";

    overpassData.elements.forEach((place) => {
      const name = place.tags.name || "Unnamed";
      const address =
        place.tags["addr:full"] ||
        place.tags["addr:street"] ||
        "Address not available";
      const phone = place.tags.phone || "Not available";
      const opening = place.tags.opening_hours || "Unknown";

      placesHTML += `<li>
        <b>${name}</b><br>
        📍 ${address}<br>
        ☎️ ${phone}<br>
        ⏰ ${opening}
      </li>`;

      // Add marker
      L.marker([place.lat, place.lon])
        .addTo(map)
        .bindPopup(
          `<b>${name}</b><br>${address}<br>☎️ ${phone}<br>⏰ ${opening}`
        );
    });

    placesHTML += "</ul>";
    document.getElementById("placesList").innerHTML = placesHTML;

    document.getElementById("mapSection").scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    
  } catch (err) {
    console.error(err);
    alert("⚠️ Failed to load nearby places.");
  }
}

// === Trigger map after AI response ===
// document
//   .getElementById("problemForm")
//   .addEventListener("submit", async function (e) {
//     e.preventDefault();

//     // existing code runs...
//     const locationName = document.getElementById("location").value.trim();

//     // Delay a bit so AI response loads first
//     setTimeout(() => {
//       loadNearbyPlaces();
//     }, 1500);
//   });
