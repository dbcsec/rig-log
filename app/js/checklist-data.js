/* Rig Log — 162-point offline RV Inspection Checklist data (16 sections) & curated Reminder Packs.
   Source: rig-log-rv-inspection-checklist.csv. Cached offline by sw.js. */
(function (root) {
  root.RIG_CHECKLIST = {
  "version": 1,
  "sections": [
    "Engine and fluids (motorhomes and tow vehicles)",
    "Tires and wheels",
    "Brakes, steering and chassis",
    "Lights and visibility",
    "Roof and exterior",
    "Windows, doors and steps",
    "Slide-outs and awnings",
    "Leveling, hitch and towing",
    "Propane",
    "Water and waste",
    "House power and solar",
    "Appliances and HVAC",
    "Generator (if equipped)",
    "Safety",
    "Interior and leak signs",
    "Seasonal and storage"
  ],
  "filters": [
    {
      "id": "all",
      "label": "All"
    },
    {
      "id": "trip",
      "label": "Before every trip"
    },
    {
      "id": "monthly",
      "label": "Monthly"
    },
    {
      "id": "quarter",
      "label": "3–6 Months"
    },
    {
      "id": "yearly",
      "label": "Yearly / Seasonal"
    },
    {
      "id": "manual",
      "label": "Per manual"
    }
  ],
  "packs": [
    {
      "id": "pre-trip",
      "name": "Essential Pre-Trip",
      "desc": "Tires, lugs, oil, leaks, lights, hitch, breakaway & propane",
      "badge": "9 reminders",
      "items": [
        "chk-002",
        "chk-012",
        "chk-020",
        "chk-026",
        "chk-043",
        "chk-076",
        "chk-080",
        "chk-086",
        "chk-091"
      ]
    },
    {
      "id": "monthly",
      "name": "Monthly Walk-Around",
      "desc": "Fluids, slide seals, house batteries, GFCI, generator & safety",
      "badge": "9 reminders",
      "items": [
        "chk-003",
        "chk-005",
        "chk-007",
        "chk-067",
        "chk-112",
        "chk-124",
        "chk-149",
        "chk-150",
        "chk-153"
      ]
    },
    {
      "id": "seasonal",
      "name": "Seasonal & Yearly",
      "desc": "Roof sealant, bearings, brakes, water heater, HVAC & winterize",
      "badge": "10 reminders",
      "items": [
        "chk-027",
        "chk-030",
        "chk-048",
        "chk-087",
        "chk-094",
        "chk-099",
        "chk-101",
        "chk-127",
        "chk-130",
        "chk-161"
      ]
    }
  ],
  "items": [
    {
      "id": "chk-001",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Engine oil and filter",
      "note": "Change on schedule; check the dipstick between changes",
      "checkEvery": "Every 5,000-10,000 miles or yearly, or per manual",
      "tags": [
        "yearly",
        "manual"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-002",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Engine oil level",
      "note": "Check the dipstick with the rig parked level",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-003",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Coolant level and condition",
      "note": "Check level and condition with the engine cold",
      "checkEvery": "Monthly and before every trip",
      "tags": [
        "trip",
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-004",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Coolant replacement",
      "note": "Flush and replace with the coolant the maker specifies",
      "checkEvery": "Per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-005",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Transmission fluid",
      "note": "Check level, color and smell",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-006",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Transmission fluid and filter",
      "note": "Change fluid and filter on schedule",
      "checkEvery": "Per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-007",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Brake fluid",
      "note": "Check the level; replace as the maker recommends",
      "checkEvery": "Check monthly; replace per manual",
      "tags": [
        "monthly",
        "manual"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-008",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Power steering fluid",
      "note": "Check the level, if your rig has hydraulic steering",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-009",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Washer fluid",
      "note": "Top it off",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-010",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Fuel filter",
      "note": "Replace on schedule (some chassis makers call it lifetime)",
      "checkEvery": "Per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-011",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Spark plugs",
      "note": "Replace on schedule (gas engines)",
      "checkEvery": "Per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-012",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Leak check",
      "note": "Look under the rig for drips or spots",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-013",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Engine air filter",
      "note": "Inspect; replace when dirty",
      "checkEvery": "Yearly or per manual (sooner if dusty)",
      "tags": [
        "yearly",
        "manual"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-014",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Cabin air filter",
      "note": "Replace, if your rig has one",
      "checkEvery": "Per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-015",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Belts",
      "note": "Look for cracks, glazing and fraying",
      "checkEvery": "Every 6 months or per manual",
      "tags": [
        "quarter",
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-016",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Radiator and coolant hoses",
      "note": "Look for swelling, cracks, seepage and loose clamps",
      "checkEvery": "Every 6 months or per manual",
      "tags": [
        "quarter",
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-017",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Radiator",
      "note": "Check for debris, leaks and bent fins",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-018",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Engine mounts",
      "note": "Look for cracking and movement",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-019",
      "section": "Engine and fluids (motorhomes and tow vehicles)",
      "title": "Alternator and charging",
      "note": "Confirm the charging voltage is in range",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-020",
      "section": "Tires and wheels",
      "title": "Tire pressure",
      "note": "Check cold, including the spare; set to the placard for your load",
      "checkEvery": "Before every trip (daily while traveling)",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-021",
      "section": "Tires and wheels",
      "title": "Tread and sidewalls",
      "note": "Look for wear, cracks, bulges and dry rot; watch for cupping or one-edge wear",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-022",
      "section": "Tires and wheels",
      "title": "Tire age (DOT date code)",
      "note": "Read the 4-digit date code on every tire, spare included; most RV tire makers say replace at 5-7 years whatever the tread",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-023",
      "section": "Tires and wheels",
      "title": "Valve stems",
      "note": "Look for cracks and leaks; make sure the stem type suits the pressure",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-024",
      "section": "Tires and wheels",
      "title": "Wheel rims",
      "note": "Look for cracks, bends, corrosion and bead-seat damage",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-025",
      "section": "Tires and wheels",
      "title": "Tire rotation",
      "note": "Rotate as the tire maker recommends",
      "checkEvery": "Per tire maker or manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-026",
      "section": "Tires and wheels",
      "title": "Lug nut torque",
      "note": "Check with a torque wrench; re-torque after any tire service",
      "checkEvery": "Before every trip and after wheel service",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-027",
      "section": "Tires and wheels",
      "title": "Wheel bearings",
      "note": "Inspect and repack or replace (towable axles; motorhome hubs per chassis manual)",
      "checkEvery": "Every 12 months or 10,000-12,000 miles",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-028",
      "section": "Tires and wheels",
      "title": "Wheel alignment",
      "note": "Check if the rig pulls or the tires wear unevenly",
      "checkEvery": "When symptoms appear, or yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-029",
      "section": "Tires and wheels",
      "title": "Spare tire and mount",
      "note": "Keep the spare inflated; check the carrier, mount and access",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-030",
      "section": "Brakes, steering and chassis",
      "title": "Brake inspection",
      "note": "Check pads or shoes, rotors or drums, and lines",
      "checkEvery": "Yearly or every 10,000-12,000 miles",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-031",
      "section": "Brakes, steering and chassis",
      "title": "Brake adjustment",
      "note": "Adjust standard electric trailer brakes as the shoes wear; self-adjusting brakes don't need it",
      "checkEvery": "About every 3,000 miles, or per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-032",
      "section": "Brakes, steering and chassis",
      "title": "Brake magnets",
      "note": "Check magnet wear, shoes, drums and wiring on electric trailer brakes (towables)",
      "checkEvery": "Every 6 months to yearly",
      "tags": [
        "quarter",
        "yearly"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-033",
      "section": "Brakes, steering and chassis",
      "title": "Brake controller",
      "note": "Set the gain and test the trailer brakes in the driveway (towables)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-034",
      "section": "Brakes, steering and chassis",
      "title": "Brake lines and hoses",
      "note": "Look for leaks, cracking and chafing",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-035",
      "section": "Brakes, steering and chassis",
      "title": "Parking brake",
      "note": "Check that it holds the rig (motorhomes)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-036",
      "section": "Brakes, steering and chassis",
      "title": "Suspension and steering",
      "note": "Check shocks, joints, bushings and steering play",
      "checkEvery": "Every 6 months, or yearly or per manual",
      "tags": [
        "quarter",
        "yearly",
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-037",
      "section": "Brakes, steering and chassis",
      "title": "Springs, shackles and equalizers",
      "note": "Look for cracked or broken leaves, worn bushings and loose U-bolts",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-038",
      "section": "Brakes, steering and chassis",
      "title": "Chassis lubrication",
      "note": "Grease the fittings, if your rig has them",
      "checkEvery": "Per manual (often every 10,000 miles or yearly)",
      "tags": [
        "yearly",
        "manual"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-039",
      "section": "Brakes, steering and chassis",
      "title": "Frame rust and damage",
      "note": "Look under the rig for rust, cracks and bent members",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-040",
      "section": "Brakes, steering and chassis",
      "title": "Underbelly",
      "note": "Look for damage, loose coroplast or water stains",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-041",
      "section": "Brakes, steering and chassis",
      "title": "Mud flaps",
      "note": "Check they are attached and not torn or dragging",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-042",
      "section": "Brakes, steering and chassis",
      "title": "Exhaust system",
      "note": "Look for leaks, rust and loose hangers",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-043",
      "section": "Lights and visibility",
      "title": "Lights and signals",
      "note": "Check headlights, brake lights, turn signals, hazards and marker lights",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-044",
      "section": "Lights and visibility",
      "title": "Exterior and porch lights",
      "note": "Check clearance, reverse and porch lights and look for cracked lenses",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-045",
      "section": "Lights and visibility",
      "title": "Horn",
      "note": "Test it",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-046",
      "section": "Lights and visibility",
      "title": "Wiper blades",
      "note": "Test wipers and washers; replace blades when they streak or chatter",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-047",
      "section": "Lights and visibility",
      "title": "Mirrors and cameras",
      "note": "Check mirror adjustment and mounts; test backup and side cameras, if equipped",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-048",
      "section": "Roof and exterior",
      "title": "Roof sealant",
      "note": "Check around vents, skylights, the AC, antennas, ladder mounts and edges for cracks, gaps and peeling",
      "checkEvery": "Every 3 months (at least every 6 per some makers)",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-049",
      "section": "Roof and exterior",
      "title": "Roof membrane",
      "note": "Look for cuts, soft spots and bubbles; feel for soft spots if the roof is walkable",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-050",
      "section": "Roof and exterior",
      "title": "Roof cleaning",
      "note": "Wash the roof with a cleaner made for your roof type",
      "checkEvery": "3-4 times a year, or per manual",
      "tags": [
        "quarter",
        "manual"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-051",
      "section": "Roof and exterior",
      "title": "Roof edges and seams",
      "note": "Check termination bars, edges and corner seams for gaps and loose fasteners",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-052",
      "section": "Roof and exterior",
      "title": "Vent covers and skylights",
      "note": "Look for cracks, yellowing and UV damage",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-053",
      "section": "Roof and exterior",
      "title": "AC mounting gasket",
      "note": "Look for a flattened gasket and signs of leaks around the AC",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-054",
      "section": "Roof and exterior",
      "title": "Roof accessory mounts",
      "note": "Check solar, satellite, Wi-Fi and rack mounts for movement and sealed fasteners",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-055",
      "section": "Roof and exterior",
      "title": "TV antenna and mounts",
      "note": "Make sure it is lowered for travel; check the mount and its sealant, if equipped",
      "checkEvery": "Before every trip; seals every 3 months",
      "tags": [
        "trip",
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-056",
      "section": "Roof and exterior",
      "title": "Ladder",
      "note": "Check mounting points and fasteners, if equipped",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-057",
      "section": "Roof and exterior",
      "title": "Exterior seams and caps",
      "note": "Check sealant at corners, front and rear caps, trim rails and windows",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-058",
      "section": "Roof and exterior",
      "title": "Sidewall delamination",
      "note": "Look for bubbles or waves in the sidewalls",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-059",
      "section": "Roof and exterior",
      "title": "Wash and wax",
      "note": "Wash the exterior; wax or protect the sidewalls and caps",
      "checkEvery": "Wax yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-060",
      "section": "Windows, doors and steps",
      "title": "Window and door seals",
      "note": "Look for cracked or shrinking seals, gaps, and stains inside the frames",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-061",
      "section": "Windows, doors and steps",
      "title": "Window weep holes",
      "note": "Keep the drain holes in window frames clear",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-062",
      "section": "Windows, doors and steps",
      "title": "Entry door and latches",
      "note": "Check the seal, hinge screws, latch and strike plate alignment",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-063",
      "section": "Windows, doors and steps",
      "title": "Baggage and compartment doors",
      "note": "Check seals, hinges, latches and alignment; look for water tracks",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-064",
      "section": "Windows, doors and steps",
      "title": "Door hinges, latches and locks",
      "note": "Lubricate with a dry or silicone lubricant",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-065",
      "section": "Windows, doors and steps",
      "title": "Emergency exit window",
      "note": "Confirm the latches work and the exit path is clear of stored gear",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-066",
      "section": "Windows, doors and steps",
      "title": "Steps",
      "note": "Lubricate and test them; check the mounts",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-067",
      "section": "Slide-outs and awnings",
      "title": "Slide seals and wipers",
      "note": "Check for tears, gaps and debris, and clean them (if equipped)",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-068",
      "section": "Slide-outs and awnings",
      "title": "Slide mechanism",
      "note": "Clean tracks and gears, lube only as the maker says, and run fully out and in",
      "checkEvery": "Every 6 months, or start and end of season",
      "tags": [
        "quarter",
        "yearly"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-069",
      "section": "Slide-outs and awnings",
      "title": "Slide hydraulic fluid",
      "note": "Check the level, if your slides are hydraulic",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-070",
      "section": "Slide-outs and awnings",
      "title": "Slide alignment and noises",
      "note": "Listen for binding or popping; confirm the room seals fully at top and bottom",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-071",
      "section": "Slide-outs and awnings",
      "title": "Slide manual override",
      "note": "Know where the override is and keep its tool in the rig",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-072",
      "section": "Slide-outs and awnings",
      "title": "Slide toppers",
      "note": "Check the fabric and spring tension; clean and dry them (if equipped)",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-073",
      "section": "Slide-outs and awnings",
      "title": "Awning",
      "note": "Check the fabric, arms and hardware; let it dry before storing; run it fully out and in",
      "checkEvery": "Monthly, and before travel",
      "tags": [
        "trip",
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-074",
      "section": "Leveling, hitch and towing",
      "title": "Leveling jacks and stabilizers",
      "note": "Check for leaks, lubricate and test them (if equipped)",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-075",
      "section": "Leveling, hitch and towing",
      "title": "Leveling hydraulic fluid",
      "note": "Check the level and look for leaks, if your leveling system is hydraulic",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-076",
      "section": "Leveling, hitch and towing",
      "title": "Hitch, coupler and safety chains",
      "note": "Look for wear and cracks; confirm the coupler is latched and pinned and the chains are crossed (towables)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-077",
      "section": "Leveling, hitch and towing",
      "title": "Tongue jack and A-frame",
      "note": "Test the jack; check mounting bolts and the A-frame for rust or cracks (towables)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-078",
      "section": "Leveling, hitch and towing",
      "title": "Weight distribution hitch",
      "note": "Check for wear and missing hardware (if equipped)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-079",
      "section": "Leveling, hitch and towing",
      "title": "Pin box and kingpin",
      "note": "Check pin box bolts, kingpin wear and cracks (fifth wheels)",
      "checkEvery": "Before every trip and every 3 months",
      "tags": [
        "trip",
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-080",
      "section": "Leveling, hitch and towing",
      "title": "Breakaway switch",
      "note": "Test it and check the breakaway battery charge (towables)",
      "checkEvery": "Before every trip; battery monthly",
      "tags": [
        "trip",
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-081",
      "section": "Leveling, hitch and towing",
      "title": "Breakaway cable",
      "note": "Route it so it pulls straight and is separate from the chains (towables)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-082",
      "section": "Leveling, hitch and towing",
      "title": "Trailer wiring plug",
      "note": "Look for corrosion, loose pins and strain relief (towables)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-083",
      "section": "Leveling, hitch and towing",
      "title": "Tow bar and baseplate",
      "note": "Check mounting bolts and joints; lubricate joints as the maker says (motorhome towing a car)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-084",
      "section": "Leveling, hitch and towing",
      "title": "Towed car setup",
      "note": "Confirm the towed car's transmission and steering settings, supplemental brake and safety cables (if towing a car)",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-085",
      "section": "Propane",
      "title": "Propane level and tanks secured",
      "note": "Check the level and that tanks or cylinders are secured",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-086",
      "section": "Propane",
      "title": "Propane leak test",
      "note": "Use soapy water or leak solution on fittings, never a flame",
      "checkEvery": "Before every trip, and whenever you smell gas",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-087",
      "section": "Propane",
      "title": "Propane regulator",
      "note": "Check for corrosion and that the vent faces the right way",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-088",
      "section": "Propane",
      "title": "Propane hoses and pigtails",
      "note": "Look for cracks, stiffness and rubbing",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-089",
      "section": "Propane",
      "title": "Propane lines",
      "note": "Check the hard lines for corrosion and road damage",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-090",
      "section": "Propane",
      "title": "Tanks and certification date",
      "note": "Look for corrosion and damage; check the certification date on cylinders",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-091",
      "section": "Propane",
      "title": "LP detector",
      "note": "Test it and check its expiration or replacement date",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-092",
      "section": "Propane",
      "title": "Propane appliance flames",
      "note": "Each burner should light and burn blue, not yellow or sooty",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-093",
      "section": "Propane",
      "title": "Propane compartment vents",
      "note": "Keep tank compartment vents clear of dirt, nests and stored gear",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-094",
      "section": "Water and waste",
      "title": "Fresh tank and lines",
      "note": "Flush and sanitize the fresh water system",
      "checkEvery": "Yearly, and when de-winterizing",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-095",
      "section": "Water and waste",
      "title": "Fresh water fill hose",
      "note": "Sanitize it with the fresh water system",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-096",
      "section": "Water and waste",
      "title": "Water pump",
      "note": "Listen for cycling and check for leaks; with all faucets closed the pump should not cycle",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-097",
      "section": "Water and waste",
      "title": "Water pump strainer",
      "note": "Clean the inlet strainer (if accessible)",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-098",
      "section": "Water and waste",
      "title": "Water filter",
      "note": "Replace the inline or canister drinking water filter",
      "checkEvery": "Every 3-6 months or per filter maker",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-099",
      "section": "Water and waste",
      "title": "Water heater flush",
      "note": "Flush out sediment; test the heater on gas and electric",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-100",
      "section": "Water and waste",
      "title": "Water heater vent",
      "note": "Inspect and clean the outside vent",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-101",
      "section": "Water and waste",
      "title": "Anode rod",
      "note": "Check on steel tanks such as Suburban (aluminum tanks don't use one); replace when more than about 75% is gone",
      "checkEvery": "Each season; replace yearly or sooner",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-102",
      "section": "Water and waste",
      "title": "Gray and black tanks",
      "note": "Dump, rinse and check the tank sensors; don't store with full tanks",
      "checkEvery": "After each trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-103",
      "section": "Water and waste",
      "title": "Black tank flush",
      "note": "Run the built-in tank flush, if equipped",
      "checkEvery": "After dumping",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-104",
      "section": "Water and waste",
      "title": "Dump valves and sewer hose",
      "note": "Check valve operation, seals and hose fittings",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-105",
      "section": "Water and waste",
      "title": "Sewer outlet and cap",
      "note": "Check the cap seal and bayonet lugs",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-106",
      "section": "Water and waste",
      "title": "Toilet seal and operation",
      "note": "Check the toilet seal and valve for leaks; lubricate the seal as the maker says",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-107",
      "section": "Water and waste",
      "title": "Under-sink plumbing",
      "note": "Look under sinks and behind the toilet for drips, stains or odor",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-108",
      "section": "Water and waste",
      "title": "Shower and bath seals",
      "note": "Check for leaks and reseal the shower area as needed",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-109",
      "section": "Water and waste",
      "title": "City water inlet",
      "note": "Check the inlet and check valve for seepage when connected",
      "checkEvery": "Each hookup",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-110",
      "section": "Water and waste",
      "title": "Water pressure regulator",
      "note": "Use a regulator on city water and confirm it holds pressure",
      "checkEvery": "Each hookup",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-111",
      "section": "House power and solar",
      "title": "Starting battery",
      "note": "Check charge, terminals and hold-down",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-112",
      "section": "House power and solar",
      "title": "House batteries",
      "note": "Check charge and terminals; avoid deep discharges",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-113",
      "section": "House power and solar",
      "title": "Flooded battery water level",
      "note": "Check electrolyte and top off with distilled water (flooded batteries only)",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-114",
      "section": "House power and solar",
      "title": "Battery cables",
      "note": "Look for chafe, loose lugs and heat marks; clean and tighten",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-115",
      "section": "House power and solar",
      "title": "Battery disconnects",
      "note": "Confirm the engine and house battery disconnects work (if equipped)",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-116",
      "section": "House power and solar",
      "title": "Battery compartment",
      "note": "Keep batteries secured and compartment vents clear",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-117",
      "section": "House power and solar",
      "title": "Battery capacity",
      "note": "Test battery capacity with a monitor or a controlled load test",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-118",
      "section": "House power and solar",
      "title": "Solar panels",
      "note": "Clean the panels; check frames, mounts and roof penetrations (if equipped)",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-119",
      "section": "House power and solar",
      "title": "Solar wiring and charge controller",
      "note": "Check wiring for UV damage; confirm controller readings match the battery type (if equipped)",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-120",
      "section": "House power and solar",
      "title": "Converter and inverter",
      "note": "Confirm the converter charges the house batteries; test the inverter (if equipped)",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-121",
      "section": "House power and solar",
      "title": "Transfer switch",
      "note": "Look for heat damage and loose terminals (if equipped)",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-122",
      "section": "House power and solar",
      "title": "Shore power cord and plug",
      "note": "Look for heat discoloration, loose or melted plug blades and corrosion",
      "checkEvery": "Before each hookup",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-123",
      "section": "House power and solar",
      "title": "Surge protector",
      "note": "Confirm the surge protector or EMS powers up with no fault (if equipped)",
      "checkEvery": "Before each hookup",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-124",
      "section": "House power and solar",
      "title": "GFCI outlets",
      "note": "Press test, then reset",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-125",
      "section": "House power and solar",
      "title": "Breaker panel",
      "note": "Look for heat discoloration, loose wires and corrosion",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-126",
      "section": "House power and solar",
      "title": "12V fuses",
      "note": "Check fuses and keep a supply of spares",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-127",
      "section": "Appliances and HVAC",
      "title": "Furnace",
      "note": "Test ignition and heat; have it inspected and cleaned before winter",
      "checkEvery": "Fall, before heating season",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-128",
      "section": "Appliances and HVAC",
      "title": "Furnace vent",
      "note": "Check the outside intake and exhaust for nests, rust and soot",
      "checkEvery": "Fall and spring",
      "tags": [
        "yearly"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-129",
      "section": "Appliances and HVAC",
      "title": "Roof AC filters",
      "note": "Clean or replace the return air filters",
      "checkEvery": "Every 3 months (every couple of weeks of summer use)",
      "tags": [
        "quarter",
        "yearly"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-130",
      "section": "Appliances and HVAC",
      "title": "Roof AC",
      "note": "Clean coils, check the shroud and look for nests; test cooling before summer",
      "checkEvery": "Before summer, yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-131",
      "section": "Appliances and HVAC",
      "title": "AC condensate drain",
      "note": "Confirm condensate drains and is not wetting the ceiling",
      "checkEvery": "During cooling season",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-132",
      "section": "Appliances and HVAC",
      "title": "Refrigerator",
      "note": "Test cooling on each power source the fridge uses",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-133",
      "section": "Appliances and HVAC",
      "title": "Refrigerator burner, flue and coils",
      "note": "Clean the burner, flue and coils; check the flame (absorption fridges)",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-134",
      "section": "Appliances and HVAC",
      "title": "Refrigerator exterior vents",
      "note": "Clean the vents and look for nests or debris",
      "checkEvery": "Every 3-6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 120,
      "initialDays": 90
    },
    {
      "id": "chk-135",
      "section": "Appliances and HVAC",
      "title": "Refrigerator door seals",
      "note": "Check for gaps and cracked gaskets",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-136",
      "section": "Appliances and HVAC",
      "title": "Vent fans",
      "note": "Test roof vent fans; clean the exhaust fan filter and blades",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-137",
      "section": "Appliances and HVAC",
      "title": "Range hood",
      "note": "Test the fan and clean the grease filter",
      "checkEvery": "Every 3 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 90,
      "initialDays": 90
    },
    {
      "id": "chk-138",
      "section": "Appliances and HVAC",
      "title": "Stove burners",
      "note": "Check ignition and a steady flame",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-139",
      "section": "Appliances and HVAC",
      "title": "Oven",
      "note": "Test it (if equipped)",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-140",
      "section": "Appliances and HVAC",
      "title": "Microwave",
      "note": "Test it (if equipped)",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-141",
      "section": "Generator (if equipped)",
      "title": "Generator oil level",
      "note": "Check the oil before running",
      "checkEvery": "Before each use",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-142",
      "section": "Generator (if equipped)",
      "title": "Generator oil and filter",
      "note": "Change the oil and the filter if the model has one",
      "checkEvery": "Every 50-150 hours or yearly, or per manual",
      "tags": [
        "yearly",
        "manual"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-143",
      "section": "Generator (if equipped)",
      "title": "Generator air filter",
      "note": "Inspect and replace when dirty",
      "checkEvery": "Every 500 hours or yearly, or per manual",
      "tags": [
        "yearly",
        "manual"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-144",
      "section": "Generator (if equipped)",
      "title": "Generator spark plug",
      "note": "Replace on the hour schedule",
      "checkEvery": "About every 450 hours, or per manual",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-145",
      "section": "Generator (if equipped)",
      "title": "Generator spark arrestor",
      "note": "Clean the screen; replace it if torn or holed",
      "checkEvery": "Yearly or each season",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-146",
      "section": "Generator (if equipped)",
      "title": "Generator exhaust",
      "note": "Look for leaks, soot trails and loose clamps; keep exhaust away from windows and vents",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-147",
      "section": "Generator (if equipped)",
      "title": "Generator fuel lines",
      "note": "Look for cracks, wetness and chafing",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-148",
      "section": "Generator (if equipped)",
      "title": "Generator mounts",
      "note": "Check mounting bolts and vibration isolators",
      "checkEvery": "Yearly",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    },
    {
      "id": "chk-149",
      "section": "Generator (if equipped)",
      "title": "Generator exercise",
      "note": "Run it under load, such as the fridge or AC",
      "checkEvery": "Monthly, about 30 minutes to 1-2 hours, or per manual",
      "tags": [
        "monthly",
        "manual"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-150",
      "section": "Safety",
      "title": "Smoke detector",
      "note": "Test it; replace the battery on schedule",
      "checkEvery": "Before every trip and monthly",
      "tags": [
        "trip",
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-151",
      "section": "Safety",
      "title": "Carbon monoxide detector",
      "note": "Test it; keep generator exhaust away from open windows and vents",
      "checkEvery": "Before every trip and monthly",
      "tags": [
        "trip",
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-152",
      "section": "Safety",
      "title": "Detector replacement",
      "note": "Replace smoke, CO and LP detectors by the date printed on the unit",
      "checkEvery": "Per the date on the detector",
      "tags": [
        "manual"
      ],
      "intervalDays": 180,
      "initialDays": 90
    },
    {
      "id": "chk-153",
      "section": "Safety",
      "title": "Fire extinguisher",
      "note": "Check the gauge and mounting; shake dry-chemical units",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-154",
      "section": "Interior and leak signs",
      "title": "Interior water leak signs",
      "note": "Look for stains on ceilings, walls, upper cabinets and around windows",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-155",
      "section": "Interior and leak signs",
      "title": "Soft floor spots",
      "note": "Check the floor near the bath, kitchen, entry door and slide edges",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-156",
      "section": "Interior and leak signs",
      "title": "Cabinet latches",
      "note": "Latch cabinets, the fridge and interior doors before travel",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-157",
      "section": "Interior and leak signs",
      "title": "Cabinet hinges and drawers",
      "note": "Tighten loose hinges, drawer slides and latches",
      "checkEvery": "Every 6 months",
      "tags": [
        "quarter"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-158",
      "section": "Interior and leak signs",
      "title": "Pests and rodents",
      "note": "Look for droppings, chewed items or wiring, and nests in vents",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-159",
      "section": "Interior and leak signs",
      "title": "Condensation and moisture",
      "note": "Watch for damp spots and condensation inside, especially in storage",
      "checkEvery": "Monthly",
      "tags": [
        "monthly"
      ],
      "intervalDays": 30,
      "initialDays": 30
    },
    {
      "id": "chk-160",
      "section": "Interior and leak signs",
      "title": "Pre-trip walk-around",
      "note": "Slides in, jacks up, steps up, antenna down, awning secured, roof vents closed; look for anything loose",
      "checkEvery": "Before every trip",
      "tags": [
        "trip"
      ],
      "intervalDays": 14,
      "initialDays": 7
    },
    {
      "id": "chk-161",
      "section": "Seasonal and storage",
      "title": "Winterize and de-winterize",
      "note": "Drain and blow out the lines, bypass the water heater, use RV antifreeze",
      "checkEvery": "Fall and spring",
      "tags": [
        "yearly"
      ],
      "intervalDays": 180,
      "initialDays": 180
    },
    {
      "id": "chk-162",
      "section": "Seasonal and storage",
      "title": "Storage prep",
      "note": "Add fuel stabilizer, charge or disconnect batteries, and rodent-proof the rig",
      "checkEvery": "Before storage",
      "tags": [
        "yearly"
      ],
      "intervalDays": 365,
      "initialDays": 365
    }
  ]
};
})(typeof globalThis !== "undefined" ? globalThis : this);
