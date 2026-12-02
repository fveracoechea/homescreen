export declare const Tmdb: {
    fetch: import("@better-fetch/fetch").BetterFetch<{
        baseURL: string;
        auth: {
            type: "Bearer";
            token: string;
        };
        schema: {
            schema: {
                "@get/3/discover/movie": {
                    output: import("zod").ZodObject<{
                        page: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            original_language: import("zod").ZodOptional<import("zod").ZodString>;
                            original_title: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            release_date: import("zod").ZodOptional<import("zod").ZodString>;
                            title: import("zod").ZodOptional<import("zod").ZodString>;
                            video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                        total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    query: import("zod").ZodObject<{
                        certification: import("zod").ZodOptional<import("zod").ZodString>;
                        "certification.gte": import("zod").ZodOptional<import("zod").ZodString>;
                        "certification.lte": import("zod").ZodOptional<import("zod").ZodString>;
                        certification_country: import("zod").ZodOptional<import("zod").ZodString>;
                        include_adult: import("zod").ZodDefault<import("zod").ZodBoolean>;
                        include_video: import("zod").ZodDefault<import("zod").ZodBoolean>;
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                        page: import("zod").ZodDefault<import("zod").ZodInt>;
                        primary_release_year: import("zod").ZodOptional<import("zod").ZodInt>;
                        "primary_release_date.gte": import("zod").ZodOptional<import("zod").ZodISODate>;
                        "primary_release_date.lte": import("zod").ZodOptional<import("zod").ZodISODate>;
                        region: import("zod").ZodOptional<import("zod").ZodString>;
                        "release_date.gte": import("zod").ZodOptional<import("zod").ZodISODate>;
                        "release_date.lte": import("zod").ZodOptional<import("zod").ZodISODate>;
                        sort_by: import("zod").ZodDefault<import("zod").ZodEnum<{
                            "original_title.asc": "original_title.asc";
                            "original_title.desc": "original_title.desc";
                            "popularity.asc": "popularity.asc";
                            "popularity.desc": "popularity.desc";
                            "primary_release_date.asc": "primary_release_date.asc";
                            "primary_release_date.desc": "primary_release_date.desc";
                            "revenue.asc": "revenue.asc";
                            "revenue.desc": "revenue.desc";
                            "title.asc": "title.asc";
                            "title.desc": "title.desc";
                            "vote_average.asc": "vote_average.asc";
                            "vote_average.desc": "vote_average.desc";
                            "vote_count.asc": "vote_count.asc";
                            "vote_count.desc": "vote_count.desc";
                        }>>;
                        "vote_average.gte": import("zod").ZodOptional<import("zod").ZodNumber>;
                        "vote_average.lte": import("zod").ZodOptional<import("zod").ZodNumber>;
                        "vote_count.gte": import("zod").ZodOptional<import("zod").ZodNumber>;
                        "vote_count.lte": import("zod").ZodOptional<import("zod").ZodNumber>;
                        watch_region: import("zod").ZodOptional<import("zod").ZodString>;
                        with_cast: import("zod").ZodOptional<import("zod").ZodString>;
                        with_companies: import("zod").ZodOptional<import("zod").ZodString>;
                        with_crew: import("zod").ZodOptional<import("zod").ZodString>;
                        with_genres: import("zod").ZodOptional<import("zod").ZodString>;
                        with_keywords: import("zod").ZodOptional<import("zod").ZodString>;
                        with_origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                        with_original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        with_people: import("zod").ZodOptional<import("zod").ZodString>;
                        with_release_type: import("zod").ZodOptional<import("zod").ZodString>;
                        "with_runtime.gte": import("zod").ZodOptional<import("zod").ZodInt>;
                        "with_runtime.lte": import("zod").ZodOptional<import("zod").ZodInt>;
                        with_watch_monetization_types: import("zod").ZodOptional<import("zod").ZodString>;
                        with_watch_providers: import("zod").ZodOptional<import("zod").ZodString>;
                        without_companies: import("zod").ZodOptional<import("zod").ZodString>;
                        without_genres: import("zod").ZodOptional<import("zod").ZodString>;
                        without_keywords: import("zod").ZodOptional<import("zod").ZodString>;
                        without_watch_providers: import("zod").ZodOptional<import("zod").ZodString>;
                        year: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/now_playing": {
                    output: import("zod").ZodObject<{
                        dates: import("zod").ZodOptional<import("zod").ZodObject<{
                            maximum: import("zod").ZodOptional<import("zod").ZodString>;
                            minimum: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>;
                        page: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            original_language: import("zod").ZodOptional<import("zod").ZodString>;
                            original_title: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            release_date: import("zod").ZodOptional<import("zod").ZodString>;
                            title: import("zod").ZodOptional<import("zod").ZodString>;
                            video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                        total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                        page: import("zod").ZodDefault<import("zod").ZodInt>;
                        region: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/popular": {
                    output: import("zod").ZodObject<{
                        page: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            original_language: import("zod").ZodOptional<import("zod").ZodString>;
                            original_title: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            release_date: import("zod").ZodOptional<import("zod").ZodString>;
                            title: import("zod").ZodOptional<import("zod").ZodString>;
                            video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                        total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                        page: import("zod").ZodDefault<import("zod").ZodInt>;
                        region: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/:movie_id": {
                    output: import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        belongs_to_collection: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        }, import("zod/v4/core").$strip>, import("zod").ZodNull]>>;
                        budget: import("zod").ZodOptional<import("zod").ZodInt>;
                        genres: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        homepage: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        imdb_id: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        origin_country: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_title: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        production_companies: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        production_countries: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        release_date: import("zod").ZodOptional<import("zod").ZodString>;
                        revenue: import("zod").ZodOptional<import("zod").ZodInt>;
                        runtime: import("zod").ZodOptional<import("zod").ZodInt>;
                        spoken_languages: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            english_name: import("zod").ZodOptional<import("zod").ZodString>;
                            iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        status: import("zod").ZodOptional<import("zod").ZodString>;
                        tagline: import("zod").ZodOptional<import("zod").ZodString>;
                        title: import("zod").ZodOptional<import("zod").ZodString>;
                        video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        movie_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        append_to_response: import("zod").ZodOptional<import("zod").ZodString>;
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/:movie_id/credits": {
                    output: import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        cast: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            gender: import("zod").ZodOptional<import("zod").ZodInt>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            original_name: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            cast_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            character: import("zod").ZodOptional<import("zod").ZodString>;
                            credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                            order: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        crew: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            gender: import("zod").ZodOptional<import("zod").ZodInt>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            original_name: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                            department: import("zod").ZodOptional<import("zod").ZodString>;
                            job: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        movie_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/:movie_id/release_dates": {
                    output: import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                            release_dates: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                certification: import("zod").ZodOptional<import("zod").ZodString>;
                                descriptors: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodUnknown>>;
                                iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                                note: import("zod").ZodOptional<import("zod").ZodString>;
                                release_date: import("zod").ZodOptional<import("zod").ZodString>;
                                type: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        movie_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/:movie_id/videos": {
                    output: import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                            iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            key: import("zod").ZodOptional<import("zod").ZodString>;
                            site: import("zod").ZodOptional<import("zod").ZodString>;
                            size: import("zod").ZodOptional<import("zod").ZodInt>;
                            type: import("zod").ZodOptional<import("zod").ZodString>;
                            official: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            published_at: import("zod").ZodOptional<import("zod").ZodString>;
                            id: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        movie_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/movie/:movie_id/watch/providers": {
                    output: import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodRecord<import("zod").ZodString, import("zod").ZodObject<{
                            link: import("zod").ZodOptional<import("zod").ZodString>;
                            flatrate: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            rent: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            buy: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            ads: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            free: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        movie_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/trending/all/:time_window": {
                    output: import("zod").ZodObject<{
                        page: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            title: import("zod").ZodOptional<import("zod").ZodString>;
                            original_language: import("zod").ZodOptional<import("zod").ZodString>;
                            original_title: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            media_type: import("zod").ZodOptional<import("zod").ZodString>;
                            genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            release_date: import("zod").ZodOptional<import("zod").ZodString>;
                            video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            first_air_date: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                        total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        time_window: import("zod").ZodEnum<{
                            day: "day";
                            week: "week";
                        }>;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/trending/movie/:time_window": {
                    output: import("zod").ZodObject<{
                        page: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            title: import("zod").ZodOptional<import("zod").ZodString>;
                            original_language: import("zod").ZodOptional<import("zod").ZodString>;
                            original_title: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            media_type: import("zod").ZodOptional<import("zod").ZodString>;
                            genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            release_date: import("zod").ZodOptional<import("zod").ZodString>;
                            video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            first_air_date: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                        total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        time_window: import("zod").ZodEnum<{
                            day: "day";
                            week: "week";
                        }>;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/tv/on_the_air": {
                    output: import("zod").ZodObject<{
                        page: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            first_air_date: import("zod").ZodOptional<import("zod").ZodString>;
                            genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            origin_country: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                            original_language: import("zod").ZodOptional<import("zod").ZodString>;
                            original_name: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        }, import("zod/v4/core").$strip>>>;
                        total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                        total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                        page: import("zod").ZodDefault<import("zod").ZodInt>;
                        timezone: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/tv/:series_id": {
                    output: import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        created_by: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            gender: import("zod").ZodOptional<import("zod").ZodInt>;
                            profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        }, import("zod/v4/core").$strip>>>;
                        episode_run_time: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        first_air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        genres: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        homepage: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        in_production: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        languages: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                        last_air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        last_episode_to_air: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                            vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            episode_number: import("zod").ZodOptional<import("zod").ZodInt>;
                            production_code: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            runtime: import("zod").ZodOptional<import("zod").ZodInt>;
                            season_number: import("zod").ZodOptional<import("zod").ZodInt>;
                            show_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            still_path: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>, import("zod").ZodNull]>>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        next_episode_to_air: import("zod").ZodOptional<import("zod").ZodUnknown>;
                        networks: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        number_of_episodes: import("zod").ZodOptional<import("zod").ZodInt>;
                        number_of_seasons: import("zod").ZodOptional<import("zod").ZodInt>;
                        origin_country: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_name: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        production_companies: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        production_countries: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        seasons: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            overview: import("zod").ZodOptional<import("zod").ZodString>;
                            poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            season_number: import("zod").ZodOptional<import("zod").ZodInt>;
                            vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        }, import("zod/v4/core").$strip>>>;
                        spoken_languages: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            english_name: import("zod").ZodOptional<import("zod").ZodString>;
                            iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        status: import("zod").ZodOptional<import("zod").ZodString>;
                        tagline: import("zod").ZodOptional<import("zod").ZodString>;
                        type: import("zod").ZodOptional<import("zod").ZodString>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        series_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        append_to_response: import("zod").ZodOptional<import("zod").ZodString>;
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/tv/:series_id/aggregate_credits": {
                    output: import("zod").ZodObject<{
                        cast: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            gender: import("zod").ZodOptional<import("zod").ZodInt>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            original_name: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            roles: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                                character: import("zod").ZodOptional<import("zod").ZodString>;
                                episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            total_episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            order: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        crew: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            gender: import("zod").ZodOptional<import("zod").ZodInt>;
                            id: import("zod").ZodOptional<import("zod").ZodInt>;
                            known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            original_name: import("zod").ZodOptional<import("zod").ZodString>;
                            popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                            profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            jobs: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                                job: import("zod").ZodOptional<import("zod").ZodString>;
                                episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            department: import("zod").ZodOptional<import("zod").ZodString>;
                            total_episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        series_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/tv/:series_id/content_ratings": {
                    output: import("zod").ZodObject<{
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            descriptors: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodUnknown>>;
                            iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                            rating: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        series_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/tv/:series_id/videos": {
                    output: import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                            iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                            name: import("zod").ZodOptional<import("zod").ZodString>;
                            key: import("zod").ZodOptional<import("zod").ZodString>;
                            site: import("zod").ZodOptional<import("zod").ZodString>;
                            size: import("zod").ZodOptional<import("zod").ZodInt>;
                            type: import("zod").ZodOptional<import("zod").ZodString>;
                            official: import("zod").ZodOptional<import("zod").ZodBoolean>;
                            published_at: import("zod").ZodOptional<import("zod").ZodString>;
                            id: import("zod").ZodOptional<import("zod").ZodString>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        series_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                    query: import("zod").ZodObject<{
                        include_video_language: import("zod").ZodOptional<import("zod").ZodString>;
                        language: import("zod").ZodDefault<import("zod").ZodString>;
                    }, import("zod/v4/core").$strict>;
                };
                "@get/3/tv/:series_id/watch/providers": {
                    output: import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        results: import("zod").ZodOptional<import("zod").ZodRecord<import("zod").ZodString, import("zod").ZodObject<{
                            link: import("zod").ZodOptional<import("zod").ZodString>;
                            flatrate: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            buy: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            rent: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            ads: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                            free: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                                logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                                provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                                provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                                display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                            }, import("zod/v4/core").$strip>>>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>;
                    params: import("zod").ZodObject<{
                        series_id: import("zod").ZodInt;
                    }, import("zod/v4/core").$strict>;
                };
            };
            config: {
                strict: true;
            };
        };
        throw: true;
        retry: number;
        timeout: number;
    }, unknown, unknown, {
        schema: {
            "@get/3/discover/movie": {
                output: import("zod").ZodObject<{
                    page: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_title: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        release_date: import("zod").ZodOptional<import("zod").ZodString>;
                        title: import("zod").ZodOptional<import("zod").ZodString>;
                        video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>>>;
                    total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                    total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                query: import("zod").ZodObject<{
                    certification: import("zod").ZodOptional<import("zod").ZodString>;
                    "certification.gte": import("zod").ZodOptional<import("zod").ZodString>;
                    "certification.lte": import("zod").ZodOptional<import("zod").ZodString>;
                    certification_country: import("zod").ZodOptional<import("zod").ZodString>;
                    include_adult: import("zod").ZodDefault<import("zod").ZodBoolean>;
                    include_video: import("zod").ZodDefault<import("zod").ZodBoolean>;
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                    page: import("zod").ZodDefault<import("zod").ZodInt>;
                    primary_release_year: import("zod").ZodOptional<import("zod").ZodInt>;
                    "primary_release_date.gte": import("zod").ZodOptional<import("zod").ZodISODate>;
                    "primary_release_date.lte": import("zod").ZodOptional<import("zod").ZodISODate>;
                    region: import("zod").ZodOptional<import("zod").ZodString>;
                    "release_date.gte": import("zod").ZodOptional<import("zod").ZodISODate>;
                    "release_date.lte": import("zod").ZodOptional<import("zod").ZodISODate>;
                    sort_by: import("zod").ZodDefault<import("zod").ZodEnum<{
                        "original_title.asc": "original_title.asc";
                        "original_title.desc": "original_title.desc";
                        "popularity.asc": "popularity.asc";
                        "popularity.desc": "popularity.desc";
                        "primary_release_date.asc": "primary_release_date.asc";
                        "primary_release_date.desc": "primary_release_date.desc";
                        "revenue.asc": "revenue.asc";
                        "revenue.desc": "revenue.desc";
                        "title.asc": "title.asc";
                        "title.desc": "title.desc";
                        "vote_average.asc": "vote_average.asc";
                        "vote_average.desc": "vote_average.desc";
                        "vote_count.asc": "vote_count.asc";
                        "vote_count.desc": "vote_count.desc";
                    }>>;
                    "vote_average.gte": import("zod").ZodOptional<import("zod").ZodNumber>;
                    "vote_average.lte": import("zod").ZodOptional<import("zod").ZodNumber>;
                    "vote_count.gte": import("zod").ZodOptional<import("zod").ZodNumber>;
                    "vote_count.lte": import("zod").ZodOptional<import("zod").ZodNumber>;
                    watch_region: import("zod").ZodOptional<import("zod").ZodString>;
                    with_cast: import("zod").ZodOptional<import("zod").ZodString>;
                    with_companies: import("zod").ZodOptional<import("zod").ZodString>;
                    with_crew: import("zod").ZodOptional<import("zod").ZodString>;
                    with_genres: import("zod").ZodOptional<import("zod").ZodString>;
                    with_keywords: import("zod").ZodOptional<import("zod").ZodString>;
                    with_origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                    with_original_language: import("zod").ZodOptional<import("zod").ZodString>;
                    with_people: import("zod").ZodOptional<import("zod").ZodString>;
                    with_release_type: import("zod").ZodOptional<import("zod").ZodString>;
                    "with_runtime.gte": import("zod").ZodOptional<import("zod").ZodInt>;
                    "with_runtime.lte": import("zod").ZodOptional<import("zod").ZodInt>;
                    with_watch_monetization_types: import("zod").ZodOptional<import("zod").ZodString>;
                    with_watch_providers: import("zod").ZodOptional<import("zod").ZodString>;
                    without_companies: import("zod").ZodOptional<import("zod").ZodString>;
                    without_genres: import("zod").ZodOptional<import("zod").ZodString>;
                    without_keywords: import("zod").ZodOptional<import("zod").ZodString>;
                    without_watch_providers: import("zod").ZodOptional<import("zod").ZodString>;
                    year: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/now_playing": {
                output: import("zod").ZodObject<{
                    dates: import("zod").ZodOptional<import("zod").ZodObject<{
                        maximum: import("zod").ZodOptional<import("zod").ZodString>;
                        minimum: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>;
                    page: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_title: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        release_date: import("zod").ZodOptional<import("zod").ZodString>;
                        title: import("zod").ZodOptional<import("zod").ZodString>;
                        video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>>>;
                    total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                    total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                    page: import("zod").ZodDefault<import("zod").ZodInt>;
                    region: import("zod").ZodOptional<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/popular": {
                output: import("zod").ZodObject<{
                    page: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_title: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        release_date: import("zod").ZodOptional<import("zod").ZodString>;
                        title: import("zod").ZodOptional<import("zod").ZodString>;
                        video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>>>;
                    total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                    total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                    page: import("zod").ZodDefault<import("zod").ZodInt>;
                    region: import("zod").ZodOptional<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/:movie_id": {
                output: import("zod").ZodObject<{
                    adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                    backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    belongs_to_collection: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    }, import("zod/v4/core").$strip>, import("zod").ZodNull]>>;
                    budget: import("zod").ZodOptional<import("zod").ZodInt>;
                    genres: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    homepage: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    imdb_id: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    origin_country: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                    original_language: import("zod").ZodOptional<import("zod").ZodString>;
                    original_title: import("zod").ZodOptional<import("zod").ZodString>;
                    overview: import("zod").ZodOptional<import("zod").ZodString>;
                    popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                    poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    production_companies: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    production_countries: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    release_date: import("zod").ZodOptional<import("zod").ZodString>;
                    revenue: import("zod").ZodOptional<import("zod").ZodInt>;
                    runtime: import("zod").ZodOptional<import("zod").ZodInt>;
                    spoken_languages: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        english_name: import("zod").ZodOptional<import("zod").ZodString>;
                        iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    status: import("zod").ZodOptional<import("zod").ZodString>;
                    tagline: import("zod").ZodOptional<import("zod").ZodString>;
                    title: import("zod").ZodOptional<import("zod").ZodString>;
                    video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                    vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                    vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    movie_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    append_to_response: import("zod").ZodOptional<import("zod").ZodString>;
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/:movie_id/credits": {
                output: import("zod").ZodObject<{
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    cast: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        gender: import("zod").ZodOptional<import("zod").ZodInt>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        original_name: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        cast_id: import("zod").ZodOptional<import("zod").ZodInt>;
                        character: import("zod").ZodOptional<import("zod").ZodString>;
                        credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                        order: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>>>;
                    crew: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        gender: import("zod").ZodOptional<import("zod").ZodInt>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        original_name: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                        department: import("zod").ZodOptional<import("zod").ZodString>;
                        job: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    movie_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/:movie_id/release_dates": {
                output: import("zod").ZodObject<{
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                        release_dates: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            certification: import("zod").ZodOptional<import("zod").ZodString>;
                            descriptors: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodUnknown>>;
                            iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                            note: import("zod").ZodOptional<import("zod").ZodString>;
                            release_date: import("zod").ZodOptional<import("zod").ZodString>;
                            type: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>>>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    movie_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/:movie_id/videos": {
                output: import("zod").ZodObject<{
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                        iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        key: import("zod").ZodOptional<import("zod").ZodString>;
                        site: import("zod").ZodOptional<import("zod").ZodString>;
                        size: import("zod").ZodOptional<import("zod").ZodInt>;
                        type: import("zod").ZodOptional<import("zod").ZodString>;
                        official: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        published_at: import("zod").ZodOptional<import("zod").ZodString>;
                        id: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    movie_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/movie/:movie_id/watch/providers": {
                output: import("zod").ZodObject<{
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodRecord<import("zod").ZodString, import("zod").ZodObject<{
                        link: import("zod").ZodOptional<import("zod").ZodString>;
                        flatrate: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        rent: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        buy: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        ads: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        free: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>>>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    movie_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/trending/all/:time_window": {
                output: import("zod").ZodObject<{
                    page: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        title: import("zod").ZodOptional<import("zod").ZodString>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_title: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        media_type: import("zod").ZodOptional<import("zod").ZodString>;
                        genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        release_date: import("zod").ZodOptional<import("zod").ZodString>;
                        video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        first_air_date: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                    total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    time_window: import("zod").ZodEnum<{
                        day: "day";
                        week: "week";
                    }>;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/trending/movie/:time_window": {
                output: import("zod").ZodObject<{
                    page: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        title: import("zod").ZodOptional<import("zod").ZodString>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_title: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        media_type: import("zod").ZodOptional<import("zod").ZodString>;
                        genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        release_date: import("zod").ZodOptional<import("zod").ZodString>;
                        video: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        first_air_date: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                    total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    time_window: import("zod").ZodEnum<{
                        day: "day";
                        week: "week";
                    }>;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/tv/on_the_air": {
                output: import("zod").ZodObject<{
                    page: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        first_air_date: import("zod").ZodOptional<import("zod").ZodString>;
                        genre_ids: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        origin_country: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                        original_language: import("zod").ZodOptional<import("zod").ZodString>;
                        original_name: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                    }, import("zod/v4/core").$strip>>>;
                    total_pages: import("zod").ZodOptional<import("zod").ZodInt>;
                    total_results: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                    page: import("zod").ZodDefault<import("zod").ZodInt>;
                    timezone: import("zod").ZodOptional<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/tv/:series_id": {
                output: import("zod").ZodObject<{
                    adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                    backdrop_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    created_by: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        gender: import("zod").ZodOptional<import("zod").ZodInt>;
                        profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    }, import("zod/v4/core").$strip>>>;
                    episode_run_time: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodInt>>;
                    first_air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    genres: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    homepage: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    in_production: import("zod").ZodOptional<import("zod").ZodBoolean>;
                    languages: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                    last_air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    last_episode_to_air: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                        vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        episode_number: import("zod").ZodOptional<import("zod").ZodInt>;
                        production_code: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        runtime: import("zod").ZodOptional<import("zod").ZodInt>;
                        season_number: import("zod").ZodOptional<import("zod").ZodInt>;
                        show_id: import("zod").ZodOptional<import("zod").ZodInt>;
                        still_path: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>, import("zod").ZodNull]>>;
                    name: import("zod").ZodOptional<import("zod").ZodString>;
                    next_episode_to_air: import("zod").ZodOptional<import("zod").ZodUnknown>;
                    networks: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    number_of_episodes: import("zod").ZodOptional<import("zod").ZodInt>;
                    number_of_seasons: import("zod").ZodOptional<import("zod").ZodInt>;
                    origin_country: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodString>>;
                    original_language: import("zod").ZodOptional<import("zod").ZodString>;
                    original_name: import("zod").ZodOptional<import("zod").ZodString>;
                    overview: import("zod").ZodOptional<import("zod").ZodString>;
                    popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                    poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                    production_companies: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        origin_country: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    production_countries: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    seasons: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        air_date: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        overview: import("zod").ZodOptional<import("zod").ZodString>;
                        poster_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        season_number: import("zod").ZodOptional<import("zod").ZodInt>;
                        vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                    }, import("zod/v4/core").$strip>>>;
                    spoken_languages: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        english_name: import("zod").ZodOptional<import("zod").ZodString>;
                        iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    status: import("zod").ZodOptional<import("zod").ZodString>;
                    tagline: import("zod").ZodOptional<import("zod").ZodString>;
                    type: import("zod").ZodOptional<import("zod").ZodString>;
                    vote_average: import("zod").ZodOptional<import("zod").ZodNumber>;
                    vote_count: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    series_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    append_to_response: import("zod").ZodOptional<import("zod").ZodString>;
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/tv/:series_id/aggregate_credits": {
                output: import("zod").ZodObject<{
                    cast: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        gender: import("zod").ZodOptional<import("zod").ZodInt>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        original_name: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        roles: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                            character: import("zod").ZodOptional<import("zod").ZodString>;
                            episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        total_episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        order: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>>>;
                    crew: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        adult: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        gender: import("zod").ZodOptional<import("zod").ZodInt>;
                        id: import("zod").ZodOptional<import("zod").ZodInt>;
                        known_for_department: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        original_name: import("zod").ZodOptional<import("zod").ZodString>;
                        popularity: import("zod").ZodOptional<import("zod").ZodNumber>;
                        profile_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                        jobs: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            credit_id: import("zod").ZodOptional<import("zod").ZodString>;
                            job: import("zod").ZodOptional<import("zod").ZodString>;
                            episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        department: import("zod").ZodOptional<import("zod").ZodString>;
                        total_episode_count: import("zod").ZodOptional<import("zod").ZodInt>;
                    }, import("zod/v4/core").$strip>>>;
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    series_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/tv/:series_id/content_ratings": {
                output: import("zod").ZodObject<{
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        descriptors: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodUnknown>>;
                        iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                        rating: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    series_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/tv/:series_id/videos": {
                output: import("zod").ZodObject<{
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                        iso_639_1: import("zod").ZodOptional<import("zod").ZodString>;
                        iso_3166_1: import("zod").ZodOptional<import("zod").ZodString>;
                        name: import("zod").ZodOptional<import("zod").ZodString>;
                        key: import("zod").ZodOptional<import("zod").ZodString>;
                        site: import("zod").ZodOptional<import("zod").ZodString>;
                        size: import("zod").ZodOptional<import("zod").ZodInt>;
                        type: import("zod").ZodOptional<import("zod").ZodString>;
                        official: import("zod").ZodOptional<import("zod").ZodBoolean>;
                        published_at: import("zod").ZodOptional<import("zod").ZodString>;
                        id: import("zod").ZodOptional<import("zod").ZodString>;
                    }, import("zod/v4/core").$strip>>>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    series_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
                query: import("zod").ZodObject<{
                    include_video_language: import("zod").ZodOptional<import("zod").ZodString>;
                    language: import("zod").ZodDefault<import("zod").ZodString>;
                }, import("zod/v4/core").$strict>;
            };
            "@get/3/tv/:series_id/watch/providers": {
                output: import("zod").ZodObject<{
                    id: import("zod").ZodOptional<import("zod").ZodInt>;
                    results: import("zod").ZodOptional<import("zod").ZodRecord<import("zod").ZodString, import("zod").ZodObject<{
                        link: import("zod").ZodOptional<import("zod").ZodString>;
                        flatrate: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        buy: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        rent: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        ads: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                        free: import("zod").ZodOptional<import("zod").ZodArray<import("zod").ZodObject<{
                            logo_path: import("zod").ZodOptional<import("zod").ZodUnion<readonly [import("zod").ZodString, import("zod").ZodNull]>>;
                            provider_id: import("zod").ZodOptional<import("zod").ZodInt>;
                            provider_name: import("zod").ZodOptional<import("zod").ZodString>;
                            display_priority: import("zod").ZodOptional<import("zod").ZodInt>;
                        }, import("zod/v4/core").$strip>>>;
                    }, import("zod/v4/core").$strip>>>;
                }, import("zod/v4/core").$strip>;
                params: import("zod").ZodObject<{
                    series_id: import("zod").ZodInt;
                }, import("zod/v4/core").$strict>;
            };
        };
        config: {
            strict: true;
        };
    }>;
};
