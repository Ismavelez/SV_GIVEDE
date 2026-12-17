// Los 14 casos de validación (1 a 7 con 4a y 4b, y 8 a 13 de la validación ampliada) corridos en el Sistema Viento V2.0 (INEEL-CFE), 16 dic 2026.
// Fuente única de los casos: la usan las pruebas de Node y el tablero de index.html.
// VD y qz son los que imprime el reporte del programa; Frz y G se recalcularon a mano con el MDOC 2020.
// sistemaViento: resultados de la estructura principal extraídos de los reportes .htm (16 dic 2026),
//   por dirección ('0' y '90'): Cpi, barlovento [qz, pz], sotavento, zonas de muros laterales,
//   Cpe/KA/pz del eje 1 de cada muro lateral, zonas de techo (90°) y lo que el programa usa en el techo a 0°.
// mapeo (caso 13): cómo se corresponden las direcciones y los muros del Sistema Viento con los de la app.
// Para agregar un caso: copia un bloque, cambia sus datos y corre `npm test`.

(function (V) {
  'use strict';
  V.casosValidacion = [
  {
    "caso": "1",
    "descripcion": "Caso base",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso1_Nave2Aguas_CDMX.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 10.645,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Ciudad de México",
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0.0,
      "categoria": 3,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 98.84,
      "qz": 384.89,
      "Frz": 0.832,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [
          [
            384.89,
            384.89
          ],
          [
            384.89,
            307.91
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -38.49,
            -115.47
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -136.51,
              -213.48
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -136.51,
              -213.48
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0.0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            384.89,
            384.89
          ],
          [
            384.89,
            307.91
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -38.49,
            -115.47
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -140.51,
              -217.49
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -140.51,
              -217.49
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0.0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "2",
    "descripcion": "Velocidad regional alta (costa)",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso2_Nave2Aguas_Veracruz.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 10.645,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Veracruz, Ver.",
      "VR": 180.0,
      "msnm": 16,
      "tau": 10.2,
      "categoria": 2,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 180.0,
      "qz": 1599.25,
      "Frz": 1.0,
      "G": 1.0502
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [
          [
            1599.25,
            1599.25
          ],
          [
            1599.25,
            1279.4
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -159.93,
            -479.78
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -567.2,
              -887.05
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -567.2,
              -887.05
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0.0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            1599.25,
            1599.25
          ],
          [
            1599.25,
            1279.4
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -159.93,
            -479.78
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -583.83,
              -903.68
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -583.83,
              -903.68
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0.0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "3",
    "descripcion": "Otra región y altitud (G)",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso3_Nave2Aguas_Monterrey.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 10.645,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Monterrey, N. L.",
      "VR": 147.5,
      "msnm": 500,
      "tau": 2.8,
      "categoria": 3,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 122.72,
      "qz": 724.36,
      "Frz": 0.832,
      "G": 1.0234
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [
          [
            724.36,
            724.36
          ],
          [
            724.36,
            579.49
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -72.44,
            -217.31
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -256.91,
              -401.78
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -256.91,
              -401.78
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0.0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            724.36,
            724.36
          ],
          [
            724.36,
            579.49
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -72.44,
            -217.31
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -264.44,
              -409.31
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -264.44,
              -409.31
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0.0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "4a",
    "descripcion": "Factor de exposición, categoría 1",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso4a_Nave2Aguas_CDMX_Cat1.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 10.645,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Ciudad de México",
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0.0,
      "categoria": 1,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 135.67,
      "qz": 725.14,
      "Frz": 1.142,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [
          [
            725.14,
            725.14
          ],
          [
            725.14,
            580.11
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -72.51,
            -217.54
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -257.18,
              -402.21
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -257.18,
              -402.21
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0.0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            725.14,
            725.14
          ],
          [
            725.14,
            580.11
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -72.51,
            -217.54
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -264.72,
              -409.75
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -264.72,
              -409.75
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0.0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "4b",
    "descripcion": "Factor de exposición, categoría 4",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso4b_Nave2Aguas_CDMX_Cat4.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 10.645,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Ciudad de México",
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0.0,
      "categoria": 4,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 79.36,
      "qz": 248.11,
      "Frz": 0.668,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [
          [
            248.11,
            248.11
          ],
          [
            248.11,
            198.49
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -24.81,
            -74.43
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -88.0,
              -137.62
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -88.0,
              -137.62
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0.0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            248.11,
            248.11
          ],
          [
            248.11,
            198.49
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -24.81,
            -74.43
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -90.58,
              -140.2
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -90.58,
              -140.2
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0.0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "5",
    "descripcion": "Pendiente 25°, altura de referencia mayor a 10 m",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso5_Nave2Aguas_CDMX_25grados.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 14.995,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 25,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Ciudad de México",
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0.0,
      "categoria": 3,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 198.6
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 100.79,
      "qz": 400.22,
      "Frz": 0.8484,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [],
        "sotavento": {
          "Cpe": -0.5,
          "pz": [
            -120.07,
            -200.11
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            11.5
          ],
          [
            -0.5,
            11.5,
            22.99
          ],
          [
            -0.3,
            22.99,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -141.95,
              -221.99
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -141.95,
              -221.99
            ]
          }
        },
        "techoSV": [
          [
            -0.6,
            0.8
          ],
          [
            0.0,
            0.8
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            384.89,
            387.96
          ],
          [
            384.89,
            307.91
          ],
          [
            400.22,
            400.22
          ],
          [
            400.22,
            320.18
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -40.02,
            -120.07
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            11.5
          ],
          [
            -0.5,
            11.5,
            22.99
          ],
          [
            -0.3,
            22.99,
            34.49
          ],
          [
            -0.2,
            34.49,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -146.11,
              -226.15
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -146.11,
              -226.15
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              5.75
            ],
            [
              -0.9,
              5.75,
              11.5
            ],
            [
              -0.5,
              11.5,
              22.99
            ],
            [
              -0.3,
              22.99,
              34.49
            ],
            [
              -0.2,
              34.49,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              5.75
            ],
            [
              -0.4,
              5.75,
              11.5
            ],
            [
              0.0,
              11.5,
              22.99
            ],
            [
              0.1,
              22.99,
              34.49
            ],
            [
              0.2,
              34.49,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "6",
    "descripcion": "Abertura dominante en muro 1 (portón 30 m²)",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso6_Nave2Aguas_CDMX_abertura.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 10.645,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "2 aguas",
      "largo": 60,
      "ancho": 30,
      "sitio": "Ciudad de México",
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0.0,
      "categoria": 3,
      "abertura": {
        "muro": 1,
        "area_m2": 30,
        "distancia_centroide_m": 30
      },
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "abertura",
        "muro": 1,
        "relacion": "6",
        "distancia": 30
      }
    },
    "esperado": {
      "VD": 98.84,
      "qz": 384.89,
      "Frz": 0.832,
      "G": 0.8382,
      "Cpi": {
        "viento_0": 0.8,
        "viento_90": -0.2
      }
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          0.8
        ],
        "90": [
          -0.2
        ]
      },
      "0": {
        "barlovento": [
          [
            384.89,
            0.0
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -423.38
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -521.4
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -521.4
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0.0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            384.89,
            384.89
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -38.49
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -140.51
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -140.51
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0.0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "7",
    "descripcion": "Techo a una agua",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso7_Nave1Agua_CDMX.htm",
      "nota": "VD y qz tal como los imprime el reporte; Frz y G recalculados a mano con el MDOC 2020 (el reporte los redondea a 2 decimales)."
    },
    "entradas": {
      "he": 8,
      "H": 13.29,
      "FT": 1.0,
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "techo": "1 agua",
      "largo": 60,
      "ancho": 30,
      "sitio": "Ciudad de México",
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0.0,
      "categoria": 3,
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 79.7,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "sellada"
      }
    },
    "esperado": {
      "VD": 99.71,
      "qz": 391.68,
      "Frz": 0.8393,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "Cpi": {
        "0": [
          -0.2,
          0.0
        ],
        "90": [
          -0.2,
          0.0
        ]
      },
      "0": {
        "barlovento": [],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -39.17,
            -117.51
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            10.65
          ],
          [
            -0.5,
            10.65,
            21.29
          ],
          [
            -0.3,
            21.29,
            30.0
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -138.92,
              -217.25
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -138.92,
              -217.25
            ]
          }
        },
        "techoSV": [
          [
            -0.38,
            0.8
          ],
          [
            0.0,
            0.8
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            384.89,
            386.25
          ],
          [
            384.89,
            307.91
          ],
          [
            391.68,
            391.68
          ],
          [
            391.68,
            313.35
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -39.17,
            -117.51
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0.0,
            10.65
          ],
          [
            -0.5,
            10.65,
            21.29
          ],
          [
            -0.3,
            21.29,
            31.94
          ],
          [
            -0.2,
            31.94,
            60.0
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -142.99,
              -221.33
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.83,
            "pz": [
              -132.23,
              -210.57
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0.0,
              5.32
            ],
            [
              -0.9,
              5.32,
              10.65
            ],
            [
              -0.5,
              10.65,
              21.29
            ],
            [
              -0.3,
              21.29,
              31.94
            ],
            [
              -0.2,
              31.94,
              60.0
            ]
          ],
          "caso2": [
            [
              -0.4,
              0.0,
              5.32
            ],
            [
              -0.4,
              5.32,
              10.65
            ],
            [
              0.0,
              10.65,
              21.29
            ],
            [
              0.1,
              21.29,
              31.94
            ],
            [
              0.2,
              31.94,
              60.0
            ]
          ],
          "KA": 0.8
        }
      }
    }
  },
  {
    "caso": "8",
    "descripcion": "Techo de 3.8° (menos de 10°), grupo A (200 años)",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso8_Nave2Aguas_CDMX_techo4grados_grupoA.htm",
      "nota": "Validación ampliada (etapa 3). VD y qz tal como los imprime el reporte; Frz y G con las fórmulas del MDOC 2020."
    },
    "entradas": {
      "FT": 1,
      "categoria": 3,
      "largo": 60,
      "ancho": 30,
      "he": 8,
      "H": 9,
      "techo": "2 aguas",
      "grupo": "A",
      "Tr": 200,
      "pendiente": 3.81,
      "sitio": "Ciudad de México",
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 180.4
      },
      "permeabilidad": {
        "tipo": "sellada"
      },
      "VR": 130.8,
      "msnm": 2232,
      "tau": 0
    },
    "esperado": {
      "VD": 108.83,
      "qz": 466.57,
      "Frz": 0.832,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "0": {
        "barlovento": [
          [
            466.57,
            466.57
          ],
          [
            466.57,
            373.26
          ]
        ],
        "sotavento": {
          "Cpe": -0.5,
          "pz": [
            -139.97,
            -233.29
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            8.5
          ],
          [
            -0.5,
            8.5,
            17
          ],
          [
            -0.3,
            17,
            25.5
          ],
          [
            -0.2,
            25.5,
            30
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -165.48,
              -258.79
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -165.48,
              -258.79
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0,
              4.25
            ],
            [
              -0.9,
              4.25,
              8.5
            ],
            [
              -0.5,
              8.5,
              17
            ],
            [
              -0.3,
              17,
              25.5
            ],
            [
              -0.2,
              25.5,
              30
            ]
          ],
          "caso2": [
            [
              -0.4,
              0,
              4.25
            ],
            [
              -0.4,
              4.25,
              8.5
            ],
            [
              0,
              8.5,
              17
            ],
            [
              0.1,
              17,
              25.5
            ],
            [
              0.2,
              25.5,
              30
            ]
          ],
          "KA": 0.81
        }
      },
      "90": {
        "barlovento": [
          [
            466.57,
            466.57
          ],
          [
            466.57,
            373.26
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -46.66,
            -139.97
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            8.5
          ],
          [
            -0.5,
            8.5,
            17
          ],
          [
            -0.3,
            17,
            25.5
          ],
          [
            -0.2,
            25.5,
            60
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -170.33,
              -263.64
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -170.33,
              -263.64
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0,
              4.25
            ],
            [
              -0.9,
              4.25,
              8.5
            ],
            [
              -0.5,
              8.5,
              17
            ],
            [
              -0.3,
              17,
              25.5
            ],
            [
              -0.2,
              25.5,
              60
            ]
          ],
          "caso2": [
            [
              -0.4,
              0,
              4.25
            ],
            [
              -0.4,
              4.25,
              8.5
            ],
            [
              0,
              8.5,
              17
            ],
            [
              0.1,
              17,
              25.5
            ],
            [
              0.2,
              25.5,
              60
            ]
          ],
          "KA": 0.8
        }
      },
      "Cpi": {
        "0": [
          -0.2,
          0
        ],
        "90": [
          -0.2,
          0
        ]
      }
    }
  },
  {
    "caso": "9",
    "descripcion": "Nave esbelta de 12 × 10 m y 20 m de alero (h/D > 1), grupo C (10 años), categoría 2",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso9_NaveEsbelta_Guadalajara_grupoC.htm",
      "nota": "Validación ampliada (etapa 3). VD y qz tal como los imprime el reporte; Frz y G con las fórmulas del MDOC 2020."
    },
    "entradas": {
      "FT": 1,
      "categoria": 2,
      "largo": 12,
      "ancho": 10,
      "he": 20,
      "H": 21,
      "techo": "2 aguas",
      "grupo": "C",
      "Tr": 10,
      "pendiente": 11.31,
      "sitio": "Guadalajara, Jal.",
      "areas": {
        "muro1": 120,
        "muro2": 105,
        "muro3": 120,
        "muro4": 105,
        "techo": 61.2
      },
      "permeabilidad": {
        "tipo": "sellada"
      },
      "VR": 92.8,
      "msnm": 1551,
      "tau": 3.5
    },
    "esperado": {
      "VD": 99.35,
      "qz": 415.28,
      "Frz": 1.0706,
      "G": 0.8952
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "0": {
        "barlovento": [
          [
            362.33,
            372.92
          ],
          [
            362.33,
            289.87
          ],
          [
            362.33,
            372.92
          ],
          [
            362.33,
            289.87
          ],
          [
            362.33,
            372.92
          ],
          [
            362.33,
            289.87
          ],
          [
            365.71,
            375.62
          ],
          [
            365.71,
            292.57
          ],
          [
            383.6,
            389.93
          ],
          [
            383.6,
            306.88
          ],
          [
            398.5,
            401.86
          ],
          [
            398.5,
            318.8
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -41.53,
            -124.58
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            10
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.8,
            "pz": [
              -132.89,
              -215.95
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.8,
            "pz": [
              -132.89,
              -215.95
            ]
          }
        },
        "techoSV": [
          [
            0,
            0.89
          ],
          [
            0.67,
            0.89
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            362.33,
            372.92
          ],
          [
            362.33,
            289.87
          ],
          [
            362.33,
            372.92
          ],
          [
            362.33,
            289.87
          ],
          [
            362.33,
            372.92
          ],
          [
            362.33,
            289.87
          ],
          [
            365.71,
            375.62
          ],
          [
            365.71,
            292.57
          ],
          [
            383.6,
            389.93
          ],
          [
            383.6,
            306.88
          ],
          [
            398.5,
            401.86
          ],
          [
            398.5,
            318.8
          ],
          [
            409.33,
            410.52
          ],
          [
            409.33,
            327.46
          ],
          [
            415.28,
            415.28
          ],
          [
            415.28,
            332.23
          ]
        ],
        "sotavento": {
          "Cpe": -0.46,
          "pz": [
            -107.97,
            -191.03
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            12
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.8,
            "pz": [
              -132.89,
              -215.95
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.8,
            "pz": [
              -132.89,
              -215.95
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -1.3,
              0,
              10.25
            ],
            [
              -0.7,
              10.25,
              12
            ]
          ],
          "caso2": [
            [
              -0.6,
              0,
              10.25
            ],
            [
              -0.3,
              10.25,
              12
            ]
          ],
          "KA": 0.85
        }
      },
      "Cpi": {
        "0": [
          -0.2,
          0
        ],
        "90": [
          -0.2,
          0
        ]
      }
    }
  },
  {
    "caso": "10",
    "descripcion": "Un muro permeable (muro 1), Tabla 4.3.8(a) caso 1",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso10_Nave2Aguas_CDMX_muro1permeable.htm",
      "nota": "Validación ampliada (etapa 3). VD y qz tal como los imprime el reporte; Frz y G con las fórmulas del MDOC 2020."
    },
    "entradas": {
      "FT": 1,
      "categoria": 3,
      "largo": 60,
      "ancho": 30,
      "he": 8,
      "H": 10.645,
      "techo": "2 aguas",
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "sitio": "Ciudad de México",
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "muros",
        "permeables": [
          1
        ]
      },
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0
    },
    "esperado": {
      "VD": 98.84,
      "qz": 384.89,
      "Frz": 0.832,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "0": {
        "barlovento": [
          [
            384.89,
            76.98
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -346.4
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -444.42
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -444.42
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            384.89,
            423.38
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            0
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -102.02
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -102.02
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60
            ]
          ],
          "caso2": [
            [
              -0.4,
              0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60
            ]
          ],
          "KA": 0.8
        }
      },
      "Cpi": {
        "0": [
          0.6
        ],
        "90": [
          -0.3
        ]
      }
    }
  },
  {
    "caso": "11",
    "descripcion": "Dos muros permeables (muros 2 y 3), Tabla 4.3.8(a) caso 2",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso11_Nave2Aguas_CDMX_muros2y3permeables.htm",
      "nota": "Validación ampliada (etapa 3). VD y qz tal como los imprime el reporte; Frz y G con las fórmulas del MDOC 2020."
    },
    "entradas": {
      "FT": 1,
      "categoria": 3,
      "largo": 60,
      "ancho": 30,
      "he": 8,
      "H": 10.645,
      "techo": "2 aguas",
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "sitio": "Ciudad de México",
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "muros",
        "permeables": [
          2,
          3
        ]
      },
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0
    },
    "esperado": {
      "VD": 98.84,
      "qz": 384.89,
      "Frz": 0.832,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "0": {
        "barlovento": [
          [
            384.89,
            423.38
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            0
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -98.02
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -98.02
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            384.89,
            346.4
          ],
          [
            384.89,
            230.93
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -76.98,
            -192.44
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -179,
              -294.47
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -179,
              -294.47
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60
            ]
          ],
          "caso2": [
            [
              -0.4,
              0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60
            ]
          ],
          "KA": 0.8
        }
      },
      "Cpi": {
        "0": [
          -0.3
        ],
        "90": [
          -0.1,
          0.2
        ]
      }
    }
  },
  {
    "caso": "12",
    "descripcion": "Abertura de 20 m² en la cabecera (muro 2) a 10 m del muro 1; sitio protegido (FT = 0.9)",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso12_Nave2Aguas_CDMX_abertura_muro2_FT09.htm",
      "nota": "Validación ampliada (etapa 3). VD y qz tal como los imprime el reporte; Frz y G con las fórmulas del MDOC 2020."
    },
    "entradas": {
      "FT": 0.9,
      "categoria": 3,
      "largo": 60,
      "ancho": 30,
      "he": 8,
      "H": 10.645,
      "techo": "2 aguas",
      "grupo": "B",
      "Tr": 50,
      "pendiente": 10,
      "sitio": "Ciudad de México",
      "areas": {
        "muro1": 48,
        "muro2": 60,
        "muro3": 48,
        "muro4": 60,
        "techo": 182.8
      },
      "permeabilidad": {
        "tipo": "abertura",
        "muro": 2,
        "relacion": "6",
        "distancia": 10
      },
      "VR": 118.8,
      "msnm": 2232,
      "tau": 0
    },
    "esperado": {
      "VD": 88.96,
      "qz": 311.76,
      "Frz": 0.832,
      "G": 0.8382
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "0": {
        "barlovento": [
          [
            311.76,
            405.29
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            62.35
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            30
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -17.04
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -17.04
            ]
          }
        },
        "techoSV": [
          [
            -0.35,
            0.81
          ],
          [
            0,
            0.81
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            311.76,
            0
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -342.94
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            9.32
          ],
          [
            -0.5,
            9.32,
            18.65
          ],
          [
            -0.3,
            18.65,
            27.97
          ],
          [
            -0.2,
            27.97,
            60
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -425.57
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -425.57
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0,
              4.66
            ],
            [
              -0.9,
              4.66,
              9.32
            ],
            [
              -0.5,
              9.32,
              18.65
            ],
            [
              -0.3,
              18.65,
              27.97
            ],
            [
              -0.2,
              27.97,
              60
            ]
          ],
          "caso2": [
            [
              -0.4,
              0,
              4.66
            ],
            [
              -0.4,
              4.66,
              9.32
            ],
            [
              0,
              9.32,
              18.65
            ],
            [
              0.1,
              18.65,
              27.97
            ],
            [
              0.2,
              27.97,
              60
            ]
          ],
          "KA": 0.8
        }
      },
      "Cpi": {
        "0": [
          -0.5
        ],
        "90": [
          0.8
        ]
      }
    }
  },
  {
    "caso": "13",
    "descripcion": "Techo a una agua con el viento por el lado alto (Veracruz)",
    "fuente": {
      "programa": "Sistema Viento V2.0 (INEEL-CFE) 2018.0.2",
      "fecha": "2026-12-16",
      "reporte": "Caso13_Nave1Agua_Veracruz_viento_lado_alto.htm",
      "nota": "Validación ampliada (etapa 3). VD y qz tal como los imprime el reporte; Frz y G con las fórmulas del MDOC 2020."
    },
    "entradas": {
      "FT": 1,
      "categoria": 3,
      "largo": 40,
      "ancho": 20,
      "he": 6,
      "H": 10,
      "techo": "1 agua",
      "grupo": "B",
      "Tr": 50,
      "pendiente": 11.31,
      "sitio": "Veracruz, Ver.",
      "areas": {
        "muro1": 36,
        "muro2": 48,
        "muro3": 60,
        "muro4": 48,
        "techo": 122.4
      },
      "permeabilidad": {
        "tipo": "sellada"
      },
      "VR": 180,
      "msnm": 16,
      "tau": 10.2
    },
    "esperado": {
      "VD": 149.76,
      "qz": 1107.04,
      "Frz": 0.832,
      "G": 1.0502
    },
    "tolerancia_relativa": 0.001,
    "sistemaViento": {
      "0": {
        "barlovento": [
          [
            1107.04,
            1107.04
          ],
          [
            1107.04,
            885.63
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -110.7,
            -332.11
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            8
          ],
          [
            -0.5,
            8,
            16
          ],
          [
            -0.3,
            16,
            20
          ]
        ],
        "laterales": {
          "2": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -404.14,
              -625.55
            ]
          },
          "4": {
            "Cpe": -0.65,
            "KA": 0.87,
            "pz": [
              -404.14,
              -625.55
            ]
          }
        },
        "techoSV": [
          [
            -0.44,
            0.8
          ]
        ]
      },
      "90": {
        "barlovento": [
          [
            1107.04,
            1107.04
          ],
          [
            1107.04,
            885.63
          ]
        ],
        "sotavento": {
          "Cpe": -0.3,
          "pz": [
            -110.7,
            -332.11
          ]
        },
        "lateralZonas": [
          [
            -0.65,
            0,
            8
          ],
          [
            -0.5,
            8,
            16
          ],
          [
            -0.3,
            16,
            24
          ],
          [
            -0.2,
            24,
            40
          ]
        ],
        "laterales": {
          "1": {
            "Cpe": -0.65,
            "KA": 0.85,
            "pz": [
              -392.63,
              -614.04
            ]
          },
          "3": {
            "Cpe": -0.65,
            "KA": 0.89,
            "pz": [
              -415.66,
              -637.07
            ]
          }
        },
        "techoZonas": {
          "caso1": [
            [
              -0.9,
              0,
              4
            ],
            [
              -0.9,
              4,
              8
            ],
            [
              -0.5,
              8,
              16
            ],
            [
              -0.3,
              16,
              24
            ],
            [
              -0.2,
              24,
              40
            ]
          ],
          "caso2": [
            [
              -0.4,
              0,
              4
            ],
            [
              -0.4,
              4,
              8
            ],
            [
              0,
              8,
              16
            ],
            [
              0.1,
              16,
              24
            ],
            [
              0.2,
              24,
              40
            ]
          ],
          "KA": 0.8
        }
      },
      "Cpi": {
        "0": [
          -0.2,
          0
        ],
        "90": [
          -0.2,
          0
        ]
      }
    },
    "mapeo": {
      "nota": "El Sistema Viento pone el muro alto como muro 1 y llama 0° al viento sobre él; en la app el muro alto es el 3 y ese viento es 180°.",
      "direcciones": {
        "0": 180,
        "90": 90
      },
      "muros": {
        "1": 3,
        "2": 2,
        "3": 1,
        "4": 4
      }
    }
  }
];
})(globalThis.Viento = globalThis.Viento || {});
