import type { PipelineStage } from "mongoose";

// Construim interogarea pentru identificarea celui mai mare
// număr utilizat de documentele cu un anumit prefix.
export function buildLastSequencePipeline(prefix: string): PipelineStage[] {
  // Acceptăm exclusiv prefixe formate din litere mari.
  if (!/^[A-Z]+$/.test(prefix)) {
    throw new Error("Prefixul documentului este invalid.");
  }

  return [
    // Selectăm exclusiv identificatorii cu prefixul solicitat
    // urmat de una sau mai multe cifre.
    {
      $match: {
        id: {
          $regex: `^${prefix}[0-9]+$`,
        },
      },
    },

    // Eliminăm prefixul și convertim partea numerică.
    {
      $project: {
        _id: 0,
        sequence: {
          $toLong: {
            $substrBytes: [
              "$id",
              prefix.length,
              {
                $subtract: [{ $strLenBytes: "$id" }, prefix.length],
              },
            ],
          },
        },
      },
    },

    // Determinăm cel mai mare număr utilizat.
    {
      $group: {
        _id: null,
        sequence: {
          $max: "$sequence",
        },
      },
    },

    // Returnăm exclusiv valoarea numerică.
    {
      $project: {
        _id: 0,
        sequence: 1,
      },
    },
  ];
}
