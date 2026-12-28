import { BarChart3, BrainCircuit, ExternalLink, Image as ImageIcon } from 'lucide-react'

const EDA_VISUALS = [
  {
    file: '01_global_sales_distribution.png',
    title: 'Global sales distribution',
    description: 'Examines the distribution and concentration of recorded worldwide game sales.',
    tag: 'Distribution',
  },
  {
    file: '02_global_sales_boxplot.png',
    title: 'Global sales outliers',
    description: 'Shows the spread of global sales and highlights unusually high-selling observations.',
    tag: 'Outliers',
  },
  {
    file: '03_sales_by_genre.png',
    title: 'Sales by genre',
    description: 'Compares aggregated global sales across game genres.',
    tag: 'Category comparison',
  },
  {
    file: '04_sales_by_platform.png',
    title: 'Sales by platform',
    description: 'Compares recorded sales across gaming platforms.',
    tag: 'Category comparison',
  },
  {
    file: '05_annual_sales_trend.png',
    title: 'Annual sales trend',
    description: 'Explores how recorded global sales vary across release years.',
    tag: 'Time trend',
  },
  {
    file: '06_game_releases_by_year.png',
    title: 'Game releases by year',
    description: 'Shows the number of game releases represented in each year.',
    tag: 'Time trend',
  },
  {
    file: '07_regional_sales_heatmap.png',
    title: 'Regional sales heatmap',
    description: 'Compares the regional sales profile across the selected categories.',
    tag: 'Regional analysis',
  },
  {
    file: '08_top_publishers.png',
    title: 'Top publishers',
    description: 'Highlights publisher-level sales performance in the historical data.',
    tag: 'Publisher analysis',
  },
  {
    file: '09_correlation_heatmap.png',
    title: 'Correlation heatmap',
    description: 'Visualizes pairwise relationships among numeric variables; correlation does not establish causation.',
    tag: 'Relationships',
  },
  {
    file: '10_critic_score_vs_sales.png',
    title: 'Critic score vs. sales',
    description: 'Explores the relationship between critic scores and recorded global sales.',
    tag: 'Relationships',
  },
]

const ML_VISUALS = [
  {
    file: '01_actual_vs_predicted.png',
    title: 'Actual vs. predicted sales',
    description: 'Compares model predictions with observed target values on the evaluation data.',
    tag: 'Model diagnostics',
  },
  {
    file: '02_residual_distribution.png',
    title: 'Residual distribution',
    description: 'Shows the distribution of prediction errors and helps reveal systematic patterns.',
    tag: 'Model diagnostics',
  },
  {
    file: '03_feature_importance.png',
    title: 'Feature importance',
    description: 'Displays the Random Forest model’s relative feature-importance scores; these are not causal effects.',
    tag: 'Model interpretation',
  },
  {
    file: '04_model_performance_comparison.png',
    title: 'Model performance comparison',
    description: 'Compares the evaluated model with the baseline using the metrics shown in the original figure.',
    tag: 'Model evaluation',
  },
]

function VisualCard({ visual, basePath, index }) {
  const imagePath = `${basePath}/${visual.file}`

  return (
    <article className="group min-w-0 overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/75 shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:shadow-cyan-950/20">
      <a
        href={imagePath}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${visual.title} image in a new tab`}
        className="relative block aspect-[16/10] overflow-hidden bg-slate-950/90 p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <img
          src={imagePath}
          alt={visual.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full rounded-lg object-contain transition-transform duration-500 group-hover:scale-[1.025]"
        />
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg border border-slate-600/70 bg-slate-950/90 px-2 py-1 text-[10px] font-semibold text-slate-200 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
          <ExternalLink size={11} /> Open image
        </span>
      </a>

      <div className="space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300">
            Figure {String(index + 1).padStart(2, '0')}
          </span>
          <span className="rounded-full border border-violet-400/20 bg-violet-400/10 px-2.5 py-1 text-[10px] font-semibold text-violet-200">
            {visual.tag}
          </span>
        </div>
        <h3 className="text-sm font-bold text-slate-100 sm:text-base">{visual.title}</h3>
        <p className="text-xs leading-5 text-slate-400">{visual.description}</p>
      </div>
    </article>
  )
}

function GallerySection({ title, description, visuals, basePath, icon: Icon, accent }) {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`rounded-xl border p-3 ${accent}`}>
            <Icon size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">{title}</h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-400 sm:text-sm">{description}</p>
          </div>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300">
          {visuals.length} figures
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visuals.map((visual, index) => (
          <VisualCard
            key={visual.file}
            visual={visual}
            basePath={basePath}
            index={index}
          />
        ))}
      </div>
    </section>
  )
}

export default function EDAVisualGallery() {
  return (
    <section className="space-y-8 border-t border-slate-700/70 pt-8">
      <div className="flex items-start gap-3">
        <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/10 p-3 text-cyan-300">
          <ImageIcon size={22} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">Python · Pandas · Matplotlib · Seaborn</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">EDA Insights & Visual Gallery</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            Explore the exported Python figures used to investigate sales distributions, category performance,
            historical patterns, regional differences and feature relationships. Select any figure to open its
            full-resolution image.
          </p>
        </div>
      </div>

      <GallerySection
        title="Exploratory data analysis"
        description="Ten analytical visualizations produced during the GameScope EDA workflow. These are static Python exports; the interactive charts above remain powered by React and Recharts."
        visuals={EDA_VISUALS}
        basePath="/eda"
        icon={BarChart3}
        accent="border-cyan-400/25 bg-cyan-400/10 text-cyan-300"
      />

      <GallerySection
        title="Machine-learning evaluation"
        description="Four supporting figures that help interpret Random Forest predictions, residual behaviour, feature importance and baseline comparison."
        visuals={ML_VISUALS}
        basePath="/ml"
        icon={BrainCircuit}
        accent="border-violet-400/25 bg-violet-400/10 text-violet-300"
      />

    </section>
  )
}
