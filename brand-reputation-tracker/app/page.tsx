'use client';

import { useEffect, useState } from "react";
import Image from "next/image";
import { supabase } from "../utils/supabaseClient";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

type Mention = {
  id?: string;
  text: string;
  source: string;
  sentiment: string;
  topic: string;
  timestamp: string;
};

function SpikeAlert({ count }: { count: number }) {
  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-red-600 text-white px-6 py-3 rounded shadow-lg animate-pulse z-50">
      🚨 Spike detected! New mentions in last hour: {count}
    </div>
  );
}

export default function Home() {
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showSpike, setShowSpike] = useState(false);
  const [spikeCount, setSpikeCount] = useState(0);

  // For sentiment trend chart
  const [chartData, setChartData] = useState({
    dates: [] as string[],
    positiveCounts: [] as number[],
    negativeCounts: [] as number[],
    neutralCounts: [] as number[],
  });

  useEffect(() => {
    fetchMentions();
  }, []);

  async function fetchMentions() {
    setLoading(true);
    const { data, error } = await supabase
      .from("mentions")
      .select("*")
      .order("timestamp", { ascending: false });
    if (!error && data) {
      setMentions(data as Mention[]);
      analyzeSpike(data as Mention[]);
      prepareChartData(data as Mention[]);
    }
    setLoading(false);
  }

  // Fake spike detection: counts mentions in last hour > 5 show alert
  function analyzeSpike(data: Mention[]) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentMentions = data.filter(m => new Date(m.timestamp) > oneHourAgo);
    if (recentMentions.length > 5) {
      setSpikeCount(recentMentions.length);
      setShowSpike(true);
      setTimeout(() => setShowSpike(false), 5000); // auto-fade after 5 sec
    }
  }

  // Prepare aggregated data for chart by day and sentiment
  function prepareChartData(data: Mention[]) {
    const dayMap = new Map<
      string,
      { positive: number; negative: number; neutral: number }
    >();

    data.forEach((m) => {
      const day = new Date(m.timestamp).toISOString().slice(0, 10);
      if (!dayMap.has(day))
        dayMap.set(day, { positive: 0, negative: 0, neutral: 0 });
      const entry = dayMap.get(day)!;
      if (m.sentiment === "positive") entry.positive++;
      else if (m.sentiment === "negative") entry.negative++;
      else entry.neutral++;
    });

    const dates = Array.from(dayMap.keys()).sort();
    const positiveCounts = dates.map((d) => dayMap.get(d)!.positive);
    const negativeCounts = dates.map((d) => dayMap.get(d)!.negative);
    const neutralCounts = dates.map((d) => dayMap.get(d)!.neutral);

    setChartData({ dates, positiveCounts, negativeCounts, neutralCounts });
  }

  async function analyzeSentiment(text: string): Promise<string> {
    const response = await fetch("/api/sentiment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();
    return data[0]?.label?.toLowerCase() || "neutral";
  }

  async function handleAddMention(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAdding(true);
    const form = e.currentTarget;
    const text = (form.elements.namedItem('text') as HTMLInputElement).value;
    const source = (form.elements.namedItem('source') as HTMLInputElement).value;
    const topic = (form.elements.namedItem('topic') as HTMLInputElement).value;
    const timestamp = new Date().toISOString();

    const sentiment = await analyzeSentiment(text);

    await supabase
      .from("mentions")
      .insert([{ text, source, sentiment, topic, timestamp }]);
    form.reset();
    fetchMentions();
    setAdding(false);
  }

  const lineChartData = {
    labels: chartData.dates,
    datasets: [
      {
        label: "Positive",
        data: chartData.positiveCounts,
        borderColor: "green",
        backgroundColor: "rgba(0,128,0,0.25)",
        fill: true,
      },
      {
        label: "Negative",
        data: chartData.negativeCounts,
        borderColor: "red",
        backgroundColor: "rgba(255,0,0,0.25)",
        fill: true,
      },
      {
        label: "Neutral",
        data: chartData.neutralCounts,
        borderColor: "gray",
        backgroundColor: "rgba(128,128,128,0.25)",
        fill: true,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-purple-600 via-pink-500 to-red-500 p-6 font-sans">
      {showSpike && <SpikeAlert count={spikeCount} />}

      <main className="max-w-5xl mx-auto bg-white dark:bg-gray-900 rounded-lg shadow-lg overflow-hidden">
        <header className="flex items-center justify-between px-8 py-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <Image
              className="dark:invert"
              src="/next.svg"
              alt="Next.js logo"
              width={80}
              height={18}
              priority
            />
            <h1 className="font-poppins text-2xl font-extrabold tracking-wide text-gray-900 dark:text-white">
              Brand Reputation Tracker
            </h1>
          </div>
        </header>

        <section className="p-8">
          <form
            onSubmit={handleAddMention}
            className="flex flex-col gap-4 max-w-xl mx-auto shadow-sm"
          >
            <input
              name="text"
              placeholder="Mention text"
              required
              className="border border-gray-300 dark:border-gray-700 shadow-sm rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-pink-500 transition"
            />
            <input
              name="source"
              placeholder="Source"
              required
              className="border border-gray-300 dark:border-gray-700 shadow-sm rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition"
            />
            <input
              name="topic"
              placeholder="Topic"
              required
              className="border border-gray-300 dark:border-gray-700 shadow-sm rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-red-500 transition"
            />
            <button
              type="submit"
              disabled={adding}
              className="bg-gradient-to-r from-purple-600 via-pink-500 to-red-500 text-white font-semibold py-3 rounded-md shadow-lg hover:from-purple-700 hover:via-pink-600 hover:to-red-600 transition-all duration-300"
            >
              {adding ? "Adding..." : "Add Mention"}
            </button>
          </form>
        </section>

        <section className="px-8 pb-8 max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold tracking-tight mb-4 text-gray-900 dark:text-gray-100 font-poppins drop-shadow-lg">
            Sentiment Trends
          </h2>
          <Line data={lineChartData} />

          <h2 className="mt-10 mb-4 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100 font-poppins drop-shadow-lg">
            Mentions
          </h2>
          {loading ? (
            <div className="text-center py-10 text-lg text-gray-700 dark:text-gray-300">
              Loading...
            </div>
          ) : mentions.length === 0 ? (
            <div className="text-center text-gray-500 dark:text-gray-400 text-lg">
              No mentions found.
            </div>
          ) : (
            <ul className="space-y-6">
              {mentions.map((m) => (
                <li
                  key={m.id || m.timestamp}
                  className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg hover:shadow-2xl transition-shadow duration-300 cursor-pointer"
                >
                  <p className="text-xl font-semibold mb-2 font-roboto">{m.text}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Source: <span className="font-medium">{m.source}</span>
                  </p>
                  <p
                    className={`mb-2 font-semibold text-sm capitalize ${
                      m.sentiment === "positive"
                        ? "text-green-600"
                        : m.sentiment === "negative"
                        ? "text-red-600"
                        : "text-gray-500"
                    }`}
                  >
                    Sentiment: {m.sentiment}
                  </p>
                  <p className="text-sm text-gray-700 dark:text-gray-500 italic">
                    Topic: {m.topic}
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(m.timestamp).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Poppins:wght@500;700;900&family=Roboto&display=swap");
        html,
        body {
          font-family: "Poppins", "Roboto", sans-serif;
        }
      `}</style>
    </div>
  );
}
