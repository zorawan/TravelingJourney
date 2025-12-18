
// -----------------------------
// Data + timeline (start July 2025)
// -----------------------------
const data = [
    { name: "Photos", values: [5, 8, 6, 7] },
    { name: "New Food", values: [5, 8, 6, 7] },
    { name: "Clothing", values: [5, 8, 6, 7] },
    { name: "Steps", values: [5, 8, 6, 7] },
    { name: "With", values: [5, 8, 6, 7] },
    { name: "suitcases", values: [5, 8, 6, 7] },
    { name: "Duration", values: [3, 4, 2, 5] },
    { name: "Cost", values: [9, 6, 8, 10] },
    { name: "Location", values: ["Strasbourg, France","Switzerland", "Paris, France","Tanzania", "Madagascar", "Mauritius", "Barcelona, Spain", "Katerskill, NY"] },
];

const startDate = new Date(2025, 6); // 6 = July (0-based)
const months = d3.range(data[0].values.length).map(i => d3.timeMonth.offset(startDate, i));

// -----------------------------
// Layout
// -----------------------------
const rowLabelW = 160;  // left label column width
const cellW = 90;       // month column width
const axisH = 30;       // axis svg height
const cellPadding = 20;

const container = d3.select("#table-chart");

// -----------------------------
// Table (body only)
// -----------------------------
const table = container
    .append("table")
    .style("border-collapse", "collapse")
    .style("font-family", "sans-serif");

const tbody = table.append("tbody");

const rows = tbody
    .selectAll("tr")
    .data(data)
    .enter()
    .append("tr");

// Row label cell
rows
    .append("td")
    .text(d => d.name)
    .style("padding", "20px")
    .style("width", `${rowLabelW}px`)
    .style("font-weight", "600");

// Value cells
rows
    .selectAll("td.value")
    .data(d => d.values)
    .enter()
    .append("td")
    .attr("class", "value")
    .text(d => d)
    .style("padding", `${cellPadding}px`)
    .style("text-align", "center")
    .style("width", `${cellW}px`);

// Optional: heat-style fill
const color = d3.scaleSequential(d3.interpolateBlues).domain([0, 20]);
tbody.selectAll("td.value")
    .style("background-color", d => color(d));

// -----------------------------
// Timeline axis (ticks) aligned to columns
// -----------------------------
const axisWidth = months.length * (cellW + cellPadding * 2);

const x = d3.scaleTime()
    .domain([
        d3.timeMonth.floor(months[0]),
        d3.timeMonth.offset(months[months.length - 1], 1) // end exclusive
    ])
    .range([0, axisWidth]);

const svg = container
    .append("svg")
    .attr("width", rowLabelW + axisWidth)
    .attr("height", axisH + 30);
const starPoint = rowLabelW + cellPadding * 2 + cellW / 2 + cellPadding;
const g = svg.append("g")

    .attr("transform", `translate(${starPoint}, ${axisH - 20})`);

g.call(
    d3.axisBottom(x)
        .ticks(d3.timeMonth.every(1))
        .tickFormat(d3.timeFormat("%b %Y"))
        .tickSize(12)
        .tickSizeOuter(0)
);

// Light styling so it reads like a timeline
g.select(".domain").attr("stroke", "#999");
g.selectAll(".tick line").attr("stroke", "#999");
g.selectAll(".tick text").style("font-size", "12px");

