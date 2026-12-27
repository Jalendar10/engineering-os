from typing import Iterable

# Standard latency histogram upper bounds in milliseconds
LATENCY_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]


def merge_histograms(histograms: Iterable[dict[str, int]]) -> dict[str, int]:
    """Merge bucketed latency distributions without averaging percentiles."""
    merged: dict[str, int] = {str(b): 0 for b in LATENCY_BUCKETS_MS}
    merged["+Inf"] = 0
    for hist in histograms:
        for bucket_key, count in hist.items():
            merged[bucket_key] = merged.get(bucket_key, 0) + int(count)
    return merged


def compute_percentile_from_buckets(bucket_counts: dict[str, int], percentile: float) -> float:
    """Compute a percentile (0..100) from cumulative histogram buckets using linear interpolation."""
    total = sum(bucket_counts.values())
    if total == 0:
        return 0.0

    target_rank = (percentile / 100.0) * total
    cumulative = 0
    prev_bound = 0.0

    for bound in LATENCY_BUCKETS_MS:
        count = bucket_counts.get(str(bound), 0)
        if cumulative + count >= target_rank:
            if count == 0:
                return float(bound)
            fraction = (target_rank - cumulative) / count
            return round(prev_bound + fraction * (bound - prev_bound), 2)
        cumulative += count
        prev_bound = float(bound)

    return float(LATENCY_BUCKETS_MS[-1])


def compute_all_percentiles(bucket_counts: dict[str, int]) -> dict[str, float | int]:
    total = sum(bucket_counts.values())
    return {
        "sample_count": total,
        "p50_ms": compute_percentile_from_buckets(bucket_counts, 50.0),
        "p75_ms": compute_percentile_from_buckets(bucket_counts, 75.0),
        "p90_ms": compute_percentile_from_buckets(bucket_counts, 90.0),
        "p95_ms": compute_percentile_from_buckets(bucket_counts, 95.0),
        "p99_ms": compute_percentile_from_buckets(bucket_counts, 99.0),
        "p99_9_ms": compute_percentile_from_buckets(bucket_counts, 99.9),
    }
