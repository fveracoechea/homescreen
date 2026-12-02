export declare const Weather: {
    read(): Promise<{
        temperatureF: number;
        conditionCode: number;
        isDay: boolean;
        timeZone: string;
        hourly: {
            timestamp: number;
            temperatureF: number;
            humidityPercent: number | null;
            conditionCode?: number | undefined;
            isDay?: boolean | undefined;
        }[];
        nextDays: {
            date: string;
            highF: number;
            lowF: number;
            conditionCode: number;
        }[];
    }> | null;
};
