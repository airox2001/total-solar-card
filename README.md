# Total Solar Card

[![Release](https://img.shields.io/github/v/release/airox2001/total-solar-card)](https://github.com/airox2001/total-solar-card/releases)
[![License: MIT](https://img.shields.io/github/license/airox2001/total-solar-card)](LICENSE)

An animated Home Assistant card that shows where your home's power comes from and where it goes:
**sun, grid, battery and house**, with live weather, the appliances that are running,
and **what the solar panels are saving you and the grid is costing you, in € per hour**.

![Total Solar Card at midday: solar powers the house and charges the battery](images/total-solar-day.png)

> **Renamed in 2.0.0.** Until 1.2.0 this card was called *Solar Flow Card*, with the file `casa-energia-card.js`
> and the type `custom:casa-energia-card`. That old type still works: the card registers it as an alias,
> so dashboards made with an older version keep working without changes. The old file `casa-energia-card.js` was
> removed from the repository in 2.2.x: the alias lives in `total-solar-card.js`, the only file you need.

*Italiano più sotto ⬇️*

## What it shows

- **Animated power flows** between sun, grid, inverter, battery and house: the dots move faster when more power flows
- **House power**, split between the inverter output (labelled *Inverter*) and the grid
- **Battery** level, charging or discharging power, capacity, time to full while charging and **time left before the inverter cuts the battery off** while discharging
- **Live weather**: animated sky (sun, clouds, rain, snow, fog, storm, stars at night), temperature with a frosty thermometer below 5°, wind speed and direction with a spinning turbine
- **Clock and date**, and the moon instead of the sun at night
- **Appliances** that are using power, sorted by watts, plus *Altro* (everything else)
- **€ boxes**: the green *risparmio* box shows what solar is saving you right now, the red *spesa* box what the grid is costing you right now, each with an optional total

The labels on the card are in **Italian**.

## Styles (new in 2.2.0)

The card comes in three styles, chosen with the `style` key. All three use **the same options**, so you can switch style
by changing one line.

- **`classic`** (default): the bright, illustrated look shown above. Leave `style` out and it looks as before (since 2.2.0 the house panel value from `load` is labelled *Inverter* instead of *Fotovoltaico*).
- **`modern`**: a dark neon dashboard with a glowing sun or moon, cyan flows and a large digital clock.
- **`military`**: an olive-green control panel with stencil labels, a radar-style sun dial and a status box
  (*AUTONOMO* on solar, *A BATTERIA* on battery, *SU RETE* on the grid).

`modern` and `military` switch between **day and night by themselves**: after sunset (from `sun.sun`) and with no
solar power the sun becomes the moon and the colours and texts follow.

![The modern and military styles, by day while the battery charges and at night while it discharges](images/styles-2.2.png)

```yaml
type: custom:total-solar-card
style: modern            # classic (default) | modern | military
pv: sensor.pv_power
load: sensor.inverter_load_power
grid: sensor.grid_power
battery_soc: sensor.battery_soc
battery_charge: sensor.battery_charge_power
battery_discharge: sensor.battery_discharge_power
weather: weather.home
price: 0.30
```

## Choose your battery (new in 2.3.0)

The battery on the card comes in two looks. You choose one with `battery_style`; both work in every style
(`classic`, `modern`, `military`) and use the same battery options.

| `battery_style` | What you get |
|---|---|
| `classic` (default) | **The usual battery**, exactly as in 2.2: a battery outline that fills up with the charge level |
| `tank` | **A liquid tank**: the level of the liquid is the charge, the surface moves while the battery charges or discharges |

![Left the classic battery, right the liquid tank: charging, resting and discharging](images/battery-styles.png)

**`classic`** is what you get when you leave `battery_style` out, so existing dashboards do not change.

**`tank`** draws the battery as a tank of liquid:

- the liquid level is the battery level (`battery_soc`), with the percentage on a label you can always read;
- the colour follows the charge: **green** above 50 %, **amber** from 21 to 50 %, **red** at 20 % or less, and also red
  while discharging within 10 points of `shutdown_soc`; empty tank with «—» when the level is unknown (grey outline in modern/military);
- while **charging** the surface waves and bubbles rise, while **discharging** they sink, at **rest** the liquid is still;
- with *reduce motion* turned on in the system settings the liquid stays still.

Write the value in lower case. Any other value (or a typo) shows the `classic` battery.
The card has no visual editor: set `battery_style` in YAML (Add card → Manual, or *Show code editor*).

```yaml
type: custom:total-solar-card
battery_style: tank       # or classic (default)
pv: sensor.pv_power
load: sensor.load_power
battery_soc: sensor.battery_soc
battery_charge: sensor.battery_charge_power
battery_discharge: sensor.battery_discharge_power
```

## Day and night

After sunset (from `sun.sun`, which Home Assistant has by default) and with no solar power, the sun becomes the moon.
With a `weather` entity the sky follows the forecast: here a clear night, with the house running on the grid.

![Total Solar Card at night: the house runs on the grid](images/total-solar-night.png)

## Time to cutoff (new in 2.1.0)

While the battery is **discharging**, the box under the battery shows how long it can still power the house
before it reaches the inverter's shutdown level, and at what time: *Stacco al 12%* (cutoff at 12 %),
*2 h 38 min*, *at 22:53*. The time follows what the house is using right now, so it shrinks when you switch on the oven
and grows when you switch it off. The box is orange, and turns red when the battery is within 10 points of the cutoff.
While the battery is **charging**, the same box shows the time to 100 % (`charge_time`), in green.

![Total Solar Card in the evening: the battery runs the house, 2 h 38 min left before the cutoff at 12 %](images/total-solar-discharge.png)

The card shows the text of the sensor you give it in `discharge_time`. A text like `2 h 38 min (at 22:53)`
is split in two lines: the part in brackets goes on the second line.
Most inverters do not provide this value, so the easiest way is a template sensor
in YAML as below, or in the UI (Settings → Devices & services → Helpers → Create helper → Template → Template sensor,
pasting only the lines under `state: >`):

```yaml
template:
  - sensor:
      - name: Battery time to cutoff
        unique_id: battery_time_to_cutoff
        state: >
          {% set soc = states('sensor.battery_soc') | float(0) %}
          {% set cutoff = states('number.battery_shutdown_soc') | float(12) %}
          {% set kwh = states('sensor.battery_capacity') | float(0) %}
          {% set w = states('sensor.battery_discharge_power') | float(0) %}
          {% if w > 50 and soc > cutoff and kwh > 0 %}
            {% set m = ((soc - cutoff) / 100 * kwh * 1000 / w * 60) | round(0) | int %}
            {% set at = now() + timedelta(minutes=m) %}
            {{ ((m // 60) ~ ' h ' if m >= 60 else '') ~ (m % 60) ~ ' min (at ' ~ at.strftime('%H:%M') ~ ')' }}
          {% else %}
            —
          {% endif %}
```

Replace the four entities with yours. If your battery capacity is in **Ah**, use `Ah × battery voltage ÷ 1000` for `kwh`.
If your inverter has no entity for the shutdown level, write the number instead (`{% set cutoff = 12 %}`).

## Installation

**HACS (recommended):** Total Solar Card is in the default HACS catalog.
Open HACS → search for **Total Solar Card** → **Download** → refresh the browser.
On Home Assistant 2026.11 and newer HACS is built in: you find it under **Settings → Marketplace**.

**Manual:** copy `total-solar-card.js` to `/config/www/` and add the resource `/local/total-solar-card.js` (JavaScript module) in Settings → Dashboards → Resources.

### Upgrading from 1.2.0 (Solar Flow Card)

- Your cards with `type: custom:casa-energia-card` keep working: you do not need to edit them.
- `total-solar-card.js` is the only file (the old `casa-energia-card.js` was removed in 2.2.x). With a manual install,
  change the resource `/local/casa-energia-card.js` to `/local/total-solar-card.js`.
- If you added the old link `https://github.com/airox2001/solar-flow-card` to HACS, GitHub forwards it to the new address.
  If HACS does not show the update, remove the old custom repository and install *Total Solar Card* from the HACS catalog.

## Configuration

The card is set up in YAML. In a dashboard: Add card → Manual, then paste:

```yaml
type: custom:total-solar-card
pv: sensor.pv_power                       # required: solar power (W)
load: sensor.inverter_load_power          # required: power the inverter gives the house (W)
grid: sensor.grid_power                   # power taken from the grid (W)
battery_soc: sensor.battery_soc           # %
battery_charge: sensor.battery_charge_power         # W
battery_discharge: sensor.battery_discharge_power   # W
weather: weather.home
daily_production: sensor.pv_energy_today  # kWh
price: 0.30                               # price per kWh: turns on the € boxes
grid_cost_total: sensor.grid_cost_today   # optional
savings_total: sensor.solar_savings_today # optional
appliances:
  - entity: sensor.washing_machine_power
    name: Lavatrice
    icon: mdi:washing-machine
  - entity: sensor.dishwasher_power
    name: Lavastoviglie
    icon: mdi:dishwasher
```

The house total is `load + grid`.

### Options

| Option | Default | Meaning |
|---|---|---|
| `style` | `classic` | Look of the card: `classic`, `modern` or `military` (see *Styles*). Any other value shows `classic` |
| `battery_style` | `classic` | Look of the battery: `classic` (the usual battery) or `tank` (liquid tank), see *Choose your battery*. Any other value shows `classic` |
| `pv` | required | Solar power sensor (W) |
| `load` | required | Power the inverter delivers to the house (W) |
| `grid` | — | Power taken from the grid (W) |
| `grid_name` | empty (shows *Rete*) | Optional name of your grid supplier, shown on the card next to *Rete* |
| `battery_soc` | — | Battery level (%) |
| `battery_charge` / `battery_discharge` | — | Battery charge and discharge power (W, both positive) |
| `battery_power` | — | Instead of the two above: one sensor, negative = charging, positive = discharging |
| `battery_capacity` | — | Sensor with the battery capacity (kWh) |
| `charge_time` | — | Entity whose state is shown as the time to 100 % while the battery is charging |
| `discharge_time` | — | Entity whose state is shown as the time left before the cutoff while the battery is discharging (see *Time to cutoff*) |
| `shutdown_soc` | — | Battery level (%) at which the inverter cuts the battery off: a number (`12`) or an entity (`number.battery_shutdown_soc`). Shown as *Stacco al 12%*; the box turns red within 10 points of it |
| `daily_production` | — | Solar energy produced today (kWh) |
| `weather` | — | `weather` entity: condition, animated sky and temperature |
| `temperature` | — | Temperature sensor, used instead of the weather temperature |
| `wind_speed` / `wind_direction` | — | Wind speed (km/h or m/s) and direction (degrees or N, NE, …) |
| `price` / `price_entity` | — | Price per kWh, as a number or an entity (`price_entity` wins). Turns on the € boxes |
| `currency` | `€` | Currency symbol |
| `grid_cost_total` | — | Sensor shown under the red box as today's grid cost |
| `savings_total` | — | Sensor shown under the green box as the solar savings total |
| `appliances` | `[]` | Power sensors shown under the house: `entity`, `name`, `icon` |
| `appliance_min_w` | `5` | Appliances below this many watts are hidden |
| `row_size` | `7` | Appliances per row; a second row appears when needed |
| `max_appliances` | `row_size × 2` | Most appliances shown (never fewer than `row_size × 2`) |
| `show_other` | `true` | Show *Altro*: house total minus the listed appliances |

### Full example

A battery with one power sensor, prices from an entity, wind and a second row of appliances:

```yaml
type: custom:total-solar-card
pv: sensor.inverter_pv_power
load: sensor.inverter_load_power
grid: sensor.grid_import_power
grid_name: Grid
battery_soc: sensor.battery_level
battery_power: sensor.battery_power        # negative = charging
battery_capacity: sensor.battery_capacity
charge_time: sensor.battery_time_to_full
discharge_time: sensor.battery_time_to_cutoff
shutdown_soc: number.battery_shutdown_soc   # or a number, e.g. 12
daily_production: sensor.pv_energy_today
weather: weather.home
temperature: sensor.outdoor_temperature
wind_speed: sensor.wind_speed
wind_direction: sensor.wind_direction
price_entity: input_number.energy_price
currency: €
grid_cost_total: sensor.grid_cost_today
savings_total: sensor.solar_savings_total
row_size: 6
appliance_min_w: 10
appliances:
  - entity: sensor.washing_machine_power
    name: Washer
    icon: mdi:washing-machine
  - entity: sensor.dishwasher_power
    name: Dishwasher
    icon: mdi:dishwasher
  - entity: sensor.fridge_power
    name: Fridge
    icon: mdi:fridge
  - entity: sensor.oven_power
    name: Oven
    icon: mdi:stove
  - entity: sensor.heat_pump_power
    name: Heat pump
    icon: mdi:heat-pump
```

## Good to know

- **How the € boxes work:** *spesa* = grid watts ÷ 1000 × price, per hour.
  *risparmio* = watts the inverter gives the house ÷ 1000 × price, per hour, while the house is not taking power from the grid.
- A flow starts moving from 15 W. *Altro* appears when the rest of the house uses at least 10 W.
- The card fills the whole width of a sections dashboard and keeps a 5 : 3 shape; a second row of appliances goes below it.
- card-mod styles are kept when the card redraws. In `modern` and `military` the card draws its own frame and background, so card-mod has little to change there.
- In `modern` and `military` an appliance without `name` shows only its watts; give each appliance a `name`.
- The cutoff box appears only while the battery is discharging (from 15 W) and `discharge_time` exists; without `discharge_time` the card works as before.
- If `pv` or `load` does not exist (a typo, a renamed sensor), the card says **Entità non trovata: `<id>`**
  (**Entity not found: `<id>`** when Home Assistant is not in Italian) and recovers by itself when the entity appears.
- The template above is an estimate: it assumes the house keeps using the same power. Inverters often keep a small reserve, so the real cutoff can come a little earlier or later.

## Fonts

The card makes no request to Google Fonts or any other server, so it works offline and on a local-only network.
The `modern` style uses the Orbitron font, embedded in `total-solar-card.js` and licensed under the
SIL Open Font License 1.1, see [OFL.txt](OFL.txt). The other texts use fonts already on your device.

---

## Italiano

Scheda animata per Home Assistant che mostra da dove arriva la corrente di casa e dove va: **sole, rete, batteria e casa**,
con il meteo dal vivo, gli elettrodomestici accesi e quanto ti fa risparmiare il fotovoltaico (o ti costa la rete) in € all'ora.

**Nome nuovo dalla 2.0.0:** fino alla 1.2.0 si chiamava *Solar Flow Card* (file `casa-energia-card.js`, tolto dalla repo nella 2.2.x).
Il vecchio `type: custom:casa-energia-card` funziona ancora, quindi le plance già fatte non vanno toccate.
Per le schede nuove usa `type: custom:total-solar-card`.

**Novità della 2.1.0:** mentre la batteria si scarica, il riquadro sotto la batteria mostra quanto manca allo stacco
(*Stacco al 12%*, il tempo e l'ora), e cambia con il consumo del momento; diventa rosso a 10 punti dallo stacco.
In carica resta il tempo per arrivare al 100%. Opzioni nuove: `discharge_time` (un sensore di testo, ad esempio il
sensore template qui sopra) e `shutdown_soc` (un numero o un'entità con la soglia di stacco dell'inverter).

**Novità della 2.3.0: scegli la batteria.** Con la chiave `battery_style` scegli tra due batterie, in tutti gli stili:
`classic` (predefinito, la batteria di sempre) oppure `tank` (serbatoio di liquido: il livello è la carica, il colore è verde
sopra il 50 %, ambra dal 21 al 50 %, rosso al 20 % o meno e in scarica entro 10 punti dallo stacco; in carica l'onda e le bolle
salgono, in scarica scendono, a riposo il liquido è fermo). Senza la chiave, o con un valore diverso da `classic`/`tank`,
la batteria resta quella di sempre. La scelta si fa in YAML (la scheda non ha un editor visuale).

**Novità della 2.2.0: tre stili.** Con la chiave `style` scegli `classic` (predefinito, l'aspetto di sempre),
`modern` (pannello scuro al neon) o `military` (quadro di comando verde oliva). Le opzioni sono le stesse per tutti e tre;
nella casa il valore di `load` (uscita dell'inverter) ora si chiama *Inverter* (prima *Fotovoltaico*);
`modern` e `military` passano da giorno a notte da soli (sole o luna, colori e testi). Il carattere Orbitron è incorporato
nel file (licenza SIL OFL 1.1, vedi `OFL.txt`): nessuna richiesta a Google Fonts.

**Installazione:** apri HACS (da Home Assistant 2026.11 è in Impostazioni → Marketplace) → cerca **Total Solar Card** → **Scarica** → ricarica il browser.
A mano: copia `total-solar-card.js` in `/config/www/` e aggiungi la risorsa `/local/total-solar-card.js` (modulo JavaScript).
Serve solo `total-solar-card.js`: se avevi la risorsa `/local/casa-energia-card.js`, sostituiscila.
Se `pv` o `load` non esistono, la scheda scrive «Entità non trovata: `<id>`» e si riprende da sola quando l'entità compare.

**Configurazione:** nella dashboard Aggiungi scheda → Manuale, poi incolla:

```yaml
type: custom:total-solar-card
pv: sensor.potenza_fotovoltaico
load: sensor.potenza_inverter_casa
grid: sensor.potenza_rete
battery_soc: sensor.batteria
battery_discharge: sensor.potenza_scarica_batteria
discharge_time: sensor.tempo_allo_stacco   # sensore template, vedi sopra
shutdown_soc: 12
weather: weather.home
price: 0.30
style: military          # oppure classic (predefinito) o modern
battery_style: tank      # oppure classic (predefinito)
```

## License

MIT (code), see [LICENSE](LICENSE). The embedded Orbitron font: SIL Open Font License 1.1, see [OFL.txt](OFL.txt).
