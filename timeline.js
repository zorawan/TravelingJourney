(async function main() {
  try {
    const container = d3.select("#table-chart");
    if (container.empty()) throw new Error('Missing <div id="table-chart"></div>');

    const CSV_PATH = "./travel_journey_segments_with_steps.csv";
    const rowsRaw = await d3.csv(CSV_PATH, d => d);

    // prefer StartDate as date column
    const dateCol = rowsRaw.columns.find(c => c.toLowerCase() === "startdate") || rowsRaw.columns[0];
    if (!dateCol) throw new Error("No date-like column found in CSV.");

    const parseDate = d3.timeParse("%Y-%m-%d");
    const rows = rowsRaw
      .map(r => ({ ...r, __date: parseDate(r[dateCol]) }))
      .filter(r => r.__date)
      .sort((a, b) => a.__date - b.__date);

    if (!rows.length) throw new Error("No rows or no parsable date values.");

    // build normalized data objects (numbers for stacking)
    const data = rows.map(r => ({
      date: r.__date,
      AvgDailyStepsFromHealth: isFinite(+r.AvgDailyStepsFromHealth) ? +r.AvgDailyStepsFromHealth : NaN,
      Suitcases: isFinite(+r.Suitcases) ? +r.Suitcases : 0,
      Bags: isFinite(+r.Bags) ? +r.Bags : 0,
      Photos: isFinite(+r.Photos) ? +r.Photos : 0,
      Videos: isFinite(+r.Videos) ? +r.Videos : 0,
      DurationDays: isFinite(+r.DurationDays) ? +r.DurationDays : ""
    }));

    // layout
    const margin = { top: 36, right: 200, bottom: 100, left: 64 };
    const gap = 18;
    const topHeight = 240;    // AvgDailyStepsFromHealth
    const midHeight = 120;    // Suitcases + Bags (stack)
    const thirdHeight = 120;  // Photos + Videos (stack)
    const innerHeight = topHeight + midHeight + thirdHeight + gap * 2;

    const containerWidth = Math.max(900, container.node().clientWidth || 1000);
    const width = containerWidth - margin.left - margin.right;
    const height = innerHeight;

    container.selectAll("*").remove();

    const svg = container.append("svg")
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom);

    const mainG = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // common x time scale
    const x = d3.scaleTime()
      .domain(d3.extent(data, d => d.date))
      .range([0, width]);

    // compute approximate bar width from adjacent dates
    const xPositions = data.map(d => x(d.date)).sort((a, b) => a - b);
    let barWidth = width * 0.02;
    if (xPositions.length > 1) {
      const diffs = [];
      for (let i = 1; i < xPositions.length; i++) diffs.push(Math.abs(xPositions[i] - xPositions[i - 1]));
      barWidth = Math.max(4, d3.min(diffs) * 0.6);
    }

    // show date ticks on top
    // show StartDate ticks on top (use each segment StartDate)
    const tickDates = data.map(d => d.date);
    const axisTop = d3.axisTop(x)
      .tickValues(tickDates)
      .tickFormat(d3.timeFormat("%Y-%m-%d"));
    mainG.append("g")
      .attr("class", "x-axis-top")
      .attr("transform", `translate(0,0)`)
      .call(axisTop)
      .selectAll("text")
      .attr("transform", "translate(0,-6) rotate(-20)")
      .style("text-anchor", "end");

    const color = d3.scaleOrdinal(d3.schemeTableau10);

    // Helper: draw single-series bar chart (top)
    function drawSingleBarChart(y0, chartHeight, key, colorValue, label) {
      const g = mainG.append("g").attr("transform", `translate(0, ${y0})`);
      const values = data.map(d => isFinite(d[key]) ? d[key] : 0).filter(v => v !== undefined);
      const yMin = d3.min(values) ?? 0;
      const yMax = d3.max(values) ?? 1;
      const y = d3.scaleLinear().domain([yMin, yMax]).nice().range([chartHeight, 0]);

      g.append("g").call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(",")));

      g.selectAll(".bar-top")
        .data(data)
        .enter()
        .append("rect")
        .attr("class", "bar-top")
        .attr("x", d => x(d.date) - barWidth / 2)
        .attr("width", barWidth)
        .attr("y", d => isFinite(d[key]) ? y(d[key]) : y(0))
        .attr("height", d => isFinite(d[key]) ? chartHeight - y(d[key]) : 0)
        .attr("fill", colorValue);

      g.append("text")
        .attr("x", 2)
        .attr("y", 12)
        .style("font-size", "12px")
        .style("font-weight", 600)
        .text(label);

      return { g, y };
    }

    // Helper: draw stacked bar chart for provided keys
    function drawStackedBarChart(y0, chartHeight, keys, label) {
      const g = mainG.append("g").attr("transform", `translate(0, ${y0})`);

      // compute max stack sum
      const sums = data.map(d => d3.sum(keys, k => d[k]));
      const yMax = d3.max(sums) ?? 1;
      const y = d3.scaleLinear().domain([0, yMax]).nice().range([chartHeight, 0]);

      g.append("g").call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(",")));

      const stack = d3.stack().keys(keys)(data);

      const layer = g.selectAll(".layer")
        .data(stack)
        .enter()
        .append("g")
        .attr("class", "layer")
        .attr("fill", d => color(d.key));

      layer.selectAll("rect")
        .data(d => d.map(v => Object.assign({}, v, { key: d.key })))
        .enter()
        .append("rect")
        .attr("x", d => x(d.data.date) - barWidth / 2)
        .attr("width", barWidth)
        .attr("y", d => y(d[1]))
        .attr("height", d => Math.max(0, y(d[0]) - y(d[1])));

      g.append("text")
        .attr("x", 2)
        .attr("y", 12)
        .style("font-size", "12px")
        .style("font-weight", 600)
        .text(label);

      return { g, y };
    }

    // Top: AvgDailyStepsFromHealth as bars
    const topY0 = 36;
    drawSingleBarChart(topY0, topHeight, "AvgDailyStepsFromHealth", color("AvgDailyStepsFromHealth"), "AvgDailyStepsFromHealth");

    // Middle: Suitcases + Bags stacked
    const midY0 = topY0 + topHeight + gap;
    drawStackedBarChart(midY0, midHeight, ["Suitcases", "Bags"], "Suitcases & Bags (stack)");

    // Third: Photos + Videos stacked
    const thirdY0 = midY0 + midHeight + gap;
    drawStackedBarChart(thirdY0, thirdHeight, ["Photos", "Videos"], "Photos & Videos (stack)");

    // Legend (right)
    const legend = svg.append("g")
      .attr("transform", `translate(${margin.left + width + 18}, ${margin.top})`);

    const legendItems = [
      { id: "AvgDailyStepsFromHealth", color: color("AvgDailyStepsFromHealth") },
      { id: "Suitcases", color: color("Suitcases") },
      { id: "Bags", color: color("Bags") },
      { id: "Photos", color: color("Photos") },
      { id: "Videos", color: color("Videos") }
    ];

    const legendItem = legend.selectAll(".legend-item")
      .data(legendItems)
      .enter()
      .append("g")
      .attr("class", "legend-item")
      .attr("transform", (d, i) => `translate(0, ${i * 20})`);

    legendItem.append("rect").attr("width", 12).attr("height", 12).attr("fill", d => d.color);
    legendItem.append("text").attr("x", 16).attr("y", 10).text(d => d.id).style("font-size", "12px");

    // DurationDays digits on bottom aligned with date x-axis
    const durationY = thirdY0 + thirdHeight + 22;
    const durationG = mainG.append("g").attr("transform", `translate(0, ${durationY})`);
    durationG.selectAll("text.duration")
      .data(data)
      .enter()
      .append("text")
      .attr("class", "duration")
      .attr("x", d => x(d.date))
      .attr("y", 0)
      .attr("dy", "0.35em")
      .style("font-size", "11px")
      .style("text-anchor", "middle")
      .text(d => (d.DurationDays !== "" ? String(d.DurationDays) : ""));

    // bottom transparent axis for reference
    mainG.append("g")
      .attr("transform", `translate(0, ${durationY + 16})`)
      .call(d3.axisBottom(x).ticks(d3.timeMonth.every(1)).tickFormat(""))
      .selectAll("text").remove();

    // tooltip: nearest date show stacked breakdown and AvgDailyStepsFromHealth
    const tooltip = container.append("div")
      .attr("class", "tooltip")
      .style("position", "absolute")
      .style("pointer-events", "none")
      .style("background", "rgba(255,255,255,0.98)")
      .style("padding", "8px")
      .style("border", "1px solid #aaa")
      .style("border-radius", "4px")
      .style("display", "none")
      .style("font-family", "sans-serif")
      .style("font-size", "12px");

    mainG.append("rect")
      .attr("width", width)
      .attr("height", height)
      .style("fill", "none")
      .style("pointer-events", "all")
      .on("mousemove", function (event) {
        const [mx] = d3.pointer(event);
        const date = x.invert(mx);
        const bis = d3.bisector(d => d.date).left;
        const i = bis(data, date);
        const r = data[Math.max(0, Math.min(data.length - 1, i))];
        if (!r) return;
        const parts = [
          `AvgDailyStepsFromHealth: ${isFinite(+r.AvgDailyStepsFromHealth) ? d3.format(",")(+r.AvgDailyStepsFromHealth) : "—"}`,
          `Suitcases: ${r.Suitcases}`,
          `Bags: ${r.Bags}`,
          `Photos: ${r.Photos}`,
          `Videos: ${r.Videos}`,
          `DurationDays: ${r.DurationDays !== "" ? r.DurationDays : "—"}`
        ];
        tooltip
          .style("display", "block")
          .style("left", `${event.pageX + 12}px`)
          .style("top", `${event.pageY + 12}px`)
          .html(`<strong>${d3.timeFormat("%Y-%m-%d")(r.date)}</strong><br/>${parts.join("<br/>")}`);
      })
      .on("mouseleave", () => tooltip.style("display", "none"));

    console.log("Rendered stacked bar charts: AvgDailyStepsFromHealth (top), Suitcases & Bags (middle stack), Photos & Videos (third stack).");
  } catch (err) {
    console.error(err);
    document.body.insertAdjacentHTML(
      "beforeend",
      `<pre style="color:#b00020;white-space:pre-wrap;">${err.stack || err}</pre>`
    );
  }
})();