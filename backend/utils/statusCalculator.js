// Calculate the weight of an individual report
export const calculateReportWeight = (report, currentTime = Date.now()) => {
  const trustScore = report.reportedBy?.trustScore ?? 50;

  const reportTime = new Date(report.reportedAt).getTime();

  const ageInMinutes = Math.max(0, (currentTime - reportTime) / (1000 * 60));

  // Reports lose half their influence every 60 minutes
  const freshnessWeight = Math.pow(0.5, ageInMinutes / 60);

  return trustScore * freshnessWeight;
};

// Calculate the most reliable value for a status field
export const calculateFieldConsensus = (reports, field) => {
  const scores = {};

  for (const report of reports) {
    const value = report[field];

    if (!value) continue;

    const weight = calculateReportWeight(report);

    scores[value] = (scores[value] || 0) + weight;
  }

  const entries = Object.entries(scores);

  if (entries.length === 0) {
    return {
      value: null,
      confidence: 0,
      status: "no_data",
    };
  }

  const totalWeight = entries.reduce((total, [, weight]) => total + weight, 0);

  // Sort by combined report weight
  entries.sort((a, b) => b[1] - a[1]);

  const winningWeight = entries[0][1];

  const confidence = Number(((winningWeight / totalWeight) * 100).toFixed(2));

  // Detect a tie between the highest-weight values
  const tiedValues = entries.filter(
    ([, weight]) => Math.abs(weight - winningWeight) < 0.000001,
  );

  if (tiedValues.length > 1) {
    return {
      value: null,
      confidence,
      status: "conflicting",
      message: "Reports are equally weighted",
    };
  }

  // Low confidence means there is no sufficiently clear winner
  if (confidence <= 60) {
    return {
      value: null,
      confidence,
      status: "uncertain",
      message: "Insufficient agreement between reports",
    };
  }

  return {
    value: entries[0][0],
    confidence,
    status: "reliable",
  };
};
