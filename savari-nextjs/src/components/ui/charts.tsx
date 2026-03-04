"use client";

import { Area, AreaChart, Bar, BarChart, Line, LineChart, Pie, PieChart, Cell, XAxis, YAxis, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "~/components/ui/chart";

interface ChartProps {
  title: string;
  data: any[];
  className?: string;
}

interface LineChartProps extends ChartProps {
  xDataKey: string;
  yDataKey: string;
  color?: string;
}

interface BarChartProps extends ChartProps {
  xDataKey: string;
  yDataKey: string;
  color?: string;
}

interface AreaChartProps extends ChartProps {
  xDataKey: string;
  yDataKey: string;
  color?: string;
}

interface PieChartProps extends ChartProps {
  dataKey: string;
  nameKey: string;
  colors?: string[];
}

const defaultChartConfig = {
  desktop: {
    label: "Desktop",
    color: "hsl(var(--chart-1))",
  },
  mobile: {
    label: "Mobile", 
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

export function CustomLineChart({ 
  title, 
  data, 
  xDataKey, 
  yDataKey, 
  color = "hsl(var(--chart-1))",
  className 
}: LineChartProps) {
  const chartConfig = {
    [yDataKey]: {
      label: title,
      color: color,
    },
  } satisfies ChartConfig;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <LineChart data={data}>
            <CartesianGrid vertical={false} />
            <XAxis 
              dataKey={xDataKey}
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <YAxis 
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line 
              dataKey={yDataKey}
              type="monotone"
              stroke={`var(--color-${yDataKey})`}
              strokeWidth={2}
              dot={{
                fill: `var(--color-${yDataKey})`,
              }}
              activeDot={{
                r: 6,
              }}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function CustomBarChart({ 
  title, 
  data, 
  xDataKey, 
  yDataKey, 
  color = "hsl(var(--chart-1))",
  className 
}: BarChartProps) {
  const chartConfig = {
    [yDataKey]: {
      label: title,
      color: color,
    },
  } satisfies ChartConfig;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <BarChart data={data}>
            <CartesianGrid vertical={false} />
            <XAxis 
              dataKey={xDataKey}
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <YAxis 
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar 
              dataKey={yDataKey} 
              fill={`var(--color-${yDataKey})`}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function CustomAreaChart({ 
  title, 
  data, 
  xDataKey, 
  yDataKey, 
  color = "hsl(var(--chart-1))",
  className 
}: AreaChartProps) {
  const chartConfig = {
    [yDataKey]: {
      label: title,
      color: color,
    },
  } satisfies ChartConfig;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <AreaChart data={data}>
            <CartesianGrid vertical={false} />
            <XAxis 
              dataKey={xDataKey}
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <YAxis 
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Area 
              dataKey={yDataKey}
              type="natural"
              fill={`var(--color-${yDataKey})`}
              fillOpacity={0.4}
              stroke={`var(--color-${yDataKey})`}
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function CustomPieChart({ 
  title, 
  data, 
  dataKey, 
  nameKey,
  colors = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"],
  className 
}: PieChartProps) {
  // Create dynamic config based on data
  const chartConfig = data.reduce((config, item, index) => {
    const key = item[nameKey];
    return {
      ...config,
      [key]: {
        label: key,
        color: colors[index % colors.length],
      },
    };
  }, {} as ChartConfig);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey={nameKey} />} />
            <Pie
              data={data}
              dataKey={dataKey}
              nameKey={nameKey}
              cx="50%"
              cy="50%"
              outerRadius={80}
              innerRadius={20}
            >
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={`var(--color-${entry[nameKey]})`}
                />
              ))}
            </Pie>
            <ChartLegend content={<ChartLegendContent nameKey={nameKey} />} />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

// Stat card component for displaying key metrics
interface StatCardProps {
  title: string;
  value: string | number;
  change?: {
    value: number;
    period: string;
    isPositive?: boolean;
  };
  icon?: React.ComponentType<{ className?: string }>;
  color?: "blue" | "green" | "yellow" | "red" | "purple";
}

export function StatCard({ title, value, change, icon: Icon, color = "blue" }: StatCardProps) {
  const colorClasses = {
    blue: "text-blue-600 bg-blue-100",
    green: "text-green-600 bg-green-100", 
    yellow: "text-yellow-600 bg-yellow-100",
    red: "text-red-600 bg-red-100",
    purple: "text-purple-600 bg-purple-100",
  };

  const changeColorClasses = {
    positive: "text-green-600",
    negative: "text-red-600",
    neutral: "text-gray-600",
  };

  const changeType = !change ? "neutral" : 
    (change.isPositive !== undefined ? 
      (change.isPositive ? "positive" : "negative") : 
      (change.value > 0 ? "positive" : change.value < 0 ? "negative" : "neutral"));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {Icon && (
          <div className={`p-2 rounded-full ${colorClasses[color]}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {change && (
          <p className={`text-xs ${changeColorClasses[changeType]}`}>
            {(change.isPositive !== undefined ? change.isPositive : change.value > 0) ? "+" : "-"}{Math.abs(change.value).toFixed(1)}% {change.period}
          </p>
        )}
      </CardContent>
    </Card>
  );
} 