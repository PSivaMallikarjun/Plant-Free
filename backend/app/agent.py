"""The planter agent. It reads a planting's history and writes a short,
encouraging message. Rule-based for now; swap in an LLM later."""


def describe_trend(series):
    """series: list of (year, ndvi or None), oldest first."""
    vals = [(y, v) for y, v in series if v is not None]
    if len(vals) < 2:
        return "not enough satellite history yet", 0.0
    first, last = vals[0][1], vals[-1][1]
    change = last - first
    pct = round(change * 100, 1)
    if change > 0.05:
        return "greener than when it was planted", pct
    if change < -0.05:
        return "less green than when it was planted", pct
    return "about the same greenness", pct


def planter_message(planting, series):
    trend, pct = describe_trend(series)
    name = planting.get("planter_name") or "there"
    species = planting.get("species", "your tree")
    year = planting.get("planted_year")
    status = planting.get("status", "alive")

    if status == "dead":
        tail = ("We're sorry it didn't survive. Saplings often fail in their first "
                "dry season. If you plant again nearby, water it deeply each week "
                "for the first two years.")
    elif status == "cloned":
        tail = ("Thanks for letting us know it was cloned. Please check the tag "
                "and record which copy is the original.")
    else:
        tail = "Keep going, every green year counts."

    return (
        f"Hi {name}, your {species} planted in {year} is {trend} "
        f"({'+' if pct >= 0 else ''}{pct} points since planting). {tail}"
    )
