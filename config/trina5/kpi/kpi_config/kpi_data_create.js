function logmsg(msg) {
    common.getLogger("**********kpi_data_create.js**********").info(msg);
}
/**
 * kpi--》生成按钮
 *
 * @param $
 * @auth wy 20250715
 */
actions.kpi_data_create = function ($, namespace, request, response) {
    logger.info("开始执行生成数据=====")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var correctionList = common.arrayList();

    var ScriptEngineManager = Java.type("javax.script.ScriptEngineManager")
    var myScriptEngineManager = new ScriptEngineManager();
    var TenantProjectService = Java.type("logwire.web.tenant.TenantProjectService")
    var TempScriptEngine = Java.type("logwire.core.script.TempScriptEngine")
    var myTenantProjectService = new TenantProjectService();

    var tenantScriptEngine = queryService.getCurrentProject().getScriptEngine()

    scriptEngine = myScriptEngineManager.getEngineByName("js")


    //===循环增加处理记录====
    rows.forEach(function (row) {

        var sone1 = row.get("sone1")//总数统计
        if (!common.isNullOrEmpty(sone1)) {
            sone1 = sformat(sone1);//格式化sql
        }
        // throw "1111";
        var kpi_config_id = row.get("id");
        var kpi_config_label = row.get("label");
        var remark1 = row.get("remark1");
        logger.info("kpi_config_id=====" + kpi_config_id)
        logger.info("kpi_config_label=====" + kpi_config_label)

        if (sone1 != null) {
            //根据config的sql查询总数
            var data_list = common.arrayList();
            try {
                logger.info("KPI配置查询=====" + sone1)
                data_list = $.queryService.jdbcTemplate.queryForList(sone1);
                logger.info("data_list==全部统计数据结果==json===============" + common.toJson(data_list))

            } catch (error) {
                logger.info("kpi_data_creat全部统计数据结果eerror=====:" + error)
            }

            //查询关联的明细
            var kpi_config_detail_list = $.queryService.select("kpi_config_detail_query")
                .eq("kpi_config_id", kpi_config_id)
                .orderBy("location_num", true)
                .orderBy("sort_num", true)
                .findAll();
            logger.info("kpi配置明细行数=====:" + kpi_config_detail_list.size())
            logger.info("kpi配置明细行.json=====:" + common.toJson(kpi_config_detail_list))
            //打分项目list
            var kpi_rating_item_result_list = common.arrayList();

            if (kpi_config_detail_list.size()) {
                for (var j = 0; j < kpi_config_detail_list.length; j++) {
                    var kpi_config_detail = kpi_config_detail_list.get(j);
                    var kpi_rating_item_map = common.hashMap();
                    var kpi_rating_item_result_map = common.hashMap();

                    //打分项目
                    var kpi_config_header__label = kpi_config_detail.get("config_header__label")
                    kpi_rating_item_map.put("config_header__label", kpi_config_header__label)
                    //国内组件打分标准
                    putRangeRating(kpi_config_detail, "1");
                    putRangeRating(kpi_config_detail, "2");
                    putRangeRating(kpi_config_detail, "3");
                    putRangeRating(kpi_config_detail, "4");
                    putRangeRating(kpi_config_detail, "5");
                    putRangeRating(kpi_config_detail, "6");
                    var detailSone1List = null;//分子数据
                    var kpi_count = 0;
                    //统计明细查询语句
                    var detailSone1 = kpi_config_detail.get("sone1")
                    //统计明细查询语句不为空时，
                    if (!common.isNullOrEmpty(detailSone1)) {
                        if (detailSone1.contains("where")) {
                            detailSone1 = sformat(detailSone1);//格式化sql
                            detailSone1List = $.queryService.jdbcTemplate.queryForList(detailSone1);
                            if (detailSone1List.size() > 0) {
                                kpi_count = detailSone1List.get("kpi_count")
                            }
                            kpi_rating_item_result_map.put("sone1", detailSone1List);
                        }
                    }
                    var detailSall1List = null;//分母数据
                    var detailSall1 = kpi_config_detail.get("sall1")
                    if (!common.isNullOrEmpty(detailSall1)) {
                        if (detailSall1 == '1' || detailSall1 == null) {
                            kpi_rating_item_result_map.put("sall1", "1");
                        } else if (detailSall1.contains("where")) {
                            detailSall1 = sformat(detailSall1);//格式化sql
                            detailSall1List = $.queryService.jdbcTemplate.queryForList(detailSall1);
                            kpi_rating_item_result_map.put("sall1", detailSall1List);
                        }
                    }
                    kpi_rating_item_map.put("sresut", kpi_rating_item_result_map)
                    kpi_rating_item_result_list.add(kpi_rating_item_map)

                }
            }
            logger.info("kpi_rating_item_result_list.json===去到打分项目之后==:" + common.toJson(kpi_rating_item_result_list))
            // logger.info("kpi_config_detail_list.json======before遍历头表查询数据创建头表数据==================:" + common.toJson(kpi_config_detail_list))


            //查询Header数据before
            var kpi_config_header_before = $.queryService.select("kpi_config_header")
                .eq("kpi_config_id", kpi_config_id)
                .eq("is_before", true)
                .eq("is_after", false)
                .findAll();

            //查询Header数据after
            var kpi_config_header_after = $.queryService.select("kpi_config_header")
                .eq("kpi_config_id", kpi_config_id)
                .eq("is_before", false)
                .eq("is_after", true)
                .findAll();


            if (kpi_config_header_before.size() > 0) {
                kpi_config_header_before.forEach(function (header) {
                    var header_sone = header.get("sone");
                    var header_sall = header.get("sall");

                    var header_col = header.get("result_col");
                    var header_formula = header.get("formula");

                    var header_map = common.hashMap();
                    var header_map_detail = common.hashMap();
                    var header_sone_list = common.arrayList();
                    var header_sall_list = common.arrayList();

                    if (!common.isNullOrEmpty(header_sone)) {
                        header_sone = sformat(header_sone)
                        header_sone_list = $.queryService.jdbcTemplate.queryForList(header_sone);
                    }
                    if (!common.isNullOrEmpty(header_sall)) {
                        header_sall = sformat(header_sall)

                        header_sall_list = $.queryService.jdbcTemplate.queryForList(header_sall);
                    }

                    header_map_detail.put("header_col", header_col);
                    header_map_detail.put("header_sone_list", header_sone_list);
                    header_map_detail.put("header_sall_list", header_sall_list);
                    header_map_detail.put("header_formula", header_formula);
                    header_map.put("header_row", header_map_detail)
                    kpi_rating_item_result_list.add(header_map)
                })

            }
            logger.info("kpi_rating_item_result_list.json===取到头before统计项目==:" + common.toJson(kpi_rating_item_result_list))
            var rate_item_id_map = common.hashMap();

            //遍历头表查询数据创建头表数据
            if (data_list.size() > 0) {
                for (var i = 0; i < data_list.length; i++) {
                    var lsp_data = data_list.get(i);
                    logger.info("lsp_data=====:" + lsp_data);
                    lsp_data.put("kpi_config_id", kpi_config_id);
                    lsp_data.put("label", kpi_config_label);
                    lsp_data.put("remark1", remark1);
                    var carrier = lsp_data.get("carrier_name");//承运商
                    logger.info("carrier=====:" + carrier)

                    var carrier_type = lsp_data.get("carrier_type");//承运商类型
                    logger.info("carrier_type=====:" + carrier_type)

                    //获取header row 赋值
                    kpi_rating_item_result_list.forEach(function (header_row_map) {
                        logger.info("header_row.json=====:" + common.toJson(header_row_map))

                        if (header_row_map.containsKey("header_row")) {
                            var header_row = header_row_map.get("header_row")
                            var header_row__header_col = header_row.get("header_col")
                            var header_row__header_sone_list = header_row.get("header_sone_list")

                            var header_row__header_formula = header_row.get("header_formula")
                            var header_row__header_sall_list = header_row.get("header_sall_list")
                            var header_row__header_count = 0;
                            if (header_row__header_sone_list != null && header_row__header_sone_list.size() > 0) {
                                //按groupby维度更新数据
                                if ("shipment_total_count".equals(header_row__header_col)) {
                                    //TODO：临时这么处理，界面上没放sall字段，后续用sall处理
                                    header_row__header_count = header_row__header_sone_list.get(0).get(header_row__header_col)
                                    //运单统计总数

                                } else {
                                    header_row__header_sone_list.forEach(function (header_sone) {
                                        //承运商和类型相同
                                        if (header_sone.get("carrier_name").equals(carrier)
                                            && header_sone.get("carrier_type").equals(carrier_type)) {
                                            header_row__header_count = header_sone.get(header_row__header_col)

                                        }
                                    })
                                }
                            }
                            logger.info("header_row__header_sall_list.json=====:" + header_row__header_sall_list)
                            logger.info("header_row__header_sall_list.json=====:" + header_row__header_sall_list.size())

                            if (header_row__header_sall_list != null && header_row__header_sall_list.size() > 0) {
                                //所有结果相同总数
                                header_row__header_count = header_row__header_sall_list.get(0).get(header_row__header_col);
                            }
                            lsp_data.put(header_row__header_col, header_row__header_count);
                        }
                    })
                    logger.info("lsp_data.json=====:" + common.toJson(lsp_data))


                    // 插入kpi_result
                    var lsp_data_with_id = $.doInNewTransaction(function (status) {
                        $.queryService.insert("kpi_result", lsp_data);
                        return lsp_data
                    });

                    logger.info("kpi_result_id111=====:" + lsp_data.get("id"));

                    var kpi_result_id = lsp_data_with_id.get("id");
                    var kpi_rating_map_check = common.arrayList();
                    var kpi_result_rating_prefix = 'kpi_rating';
                    var kpi_result_rating_col_list = common.arrayList()
                    //创建明细数据明细
                    if (kpi_config_detail_list.size()) {

                        for (var detail_row = 0; detail_row < kpi_config_detail_list.length; detail_row++) {
                            //kpi明细
                            var kpi_config_detail = kpi_config_detail_list.get(detail_row);
                            kpi_config_detail.remove("id")
                            var kpi_count = 0;//问题车数
                            var kpi_count_total = 0;//问题车数
                            var kpi_rating = 0;//kpi分数
                            var kpi_ratio = "0";
                            var sort_num = kpi_config_detail.get('sort_num')
                            var location_num = kpi_config_detail.get('location_num')
                            var detail_count = detail_row + 1;
                            var kpi_result_rating_col = kpi_result_rating_prefix + detail_count.toString();
                            var kpi_config_header__label_1 = kpi_config_detail.get("config_header__label")
                            logger.info("kpi_config_header__label 打分项目=====:" + kpi_config_header__label_1);
                            logger.info("kpi_config_header__label 明细行数=====:" + detail_count);
                            logger.info("kpi_result_rating_col 头表字段=====:" + kpi_result_rating_col);
                            logger.info("kpi_result_rating_col kpi_config_detail.json=====:" + common.toJson(kpi_config_detail));

                            //打分项目
                            //获取打分项承运商统计值
                            kpi_rating_item_result_list.forEach(function (rating_item_row) {
                                if (rating_item_row.get("config_header__label") == kpi_config_header__label_1) {
                                    var detailSone1List = rating_item_row.get("sone1")
                                    // 为空时不统计数据
                                    if (!common.isNullOrEmpty(detailSone1List)) {
                                        //获取问题数量打分
                                        detailSone1List.forEach(function (detailSone1) {
                                            if (detailSone1.get("carrier_name") == carrier && detailSone1.get("carrier_type") == carrier_type) {
                                                kpi_count = detailSall1.get("kpi_count");
                                                kpi_count = kpi_count ? kpi_count : 0;
                                            }
                                        });
                                        //总数
                                        var detailSall1List = rating_item_row.get("sall1")
                                        if (detailSall1List == "1") {
                                            kpi_count_total = 1;
                                        } else {
                                            //获取问题数量打分
                                            detailSall1List.forEach(function (detailSall1) {
                                                if (detailSall1.get("carrier_name") == carrier && detailSall1.get("carrier_type") == carrier_type) {
                                                    kpi_count_total = detailSall1.get("kpi_count_total");
                                                }
                                            });
                                        }
                                    }

                                }
                            });

                            //判断是否已经创建过打分节点，如果没有插入kpi_result_rating_item数据
                            if (!kpi_rating_map_check.contains(kpi_config_header__label_1)) {
                                kpi_rating_map_check.add(kpi_config_header__label_1)
                                //插入数据
                                var kpi_rating_map = common.hashMap();
                                kpi_rating_map.put("kpi_result_id", kpi_result_id)
                                kpi_rating_map.put("label1", kpi_config_header__label_1)
                                //分数计算增加字段是否系统计算打分
                                //先用range1来判断是不是需要计算kpi分数
                                if (!common.isNullOrEmpty(kpi_config_detail.get("range1"))
                                    //&&
                                    //!common.isNullOrEmpty(kpi_config_detail.get("sone1"))
                                ) {
                                    if (!common.isNullOrEmpty(kpi_count)) {
                                        kpi_count = 0
                                    }
                                    var check_num = 1;
                                    for (var index = 6; index > 0; index--) {
                                        var check_col_prefix = "range_number";
                                        var rating_col_prefix = "rating";
                                        var check_col = check_col_prefix + check_num.toString();
                                        var rating_col = rating_col_prefix + check_num.toString();
                                        //判断是否满足条件
                                        var checkResult = checkKpiRatingReuslt(kpi_count, kpi_count_total, kpi_config_detail, check_col, tenantScriptEngine);
                                        //满足条件打分并跳出
                                        if (checkResult.get("compare_result")) {
                                            kpi_rating = kpi_config_detail.get(rating_col);
                                            kpi_ratio = checkResult.get("calc_result")
                                            break;
                                        }
                                        check_num = check_num + 1
                                    }
                                    logger.info("kpi_rating label=====:" + kpi_config_header__label_1);

                                    logger.info("kpi_rating 分数=====:" + kpi_rating);

                                    kpi_rating_map.put("kpi_rating", kpi_rating)
                                    kpi_rating_map.put("kpi_ratio", kpi_ratio)

                                    //result分数赋值
                                    lsp_data_with_id.put(kpi_result_rating_col, kpi_rating);
                                    kpi_result_rating_col_list.add(kpi_result_rating_col);

                                }
                                var kpi_result_rating_item = common.hashMap();
                                kpi_result_rating_item = kpi_config_detail.clone();
                                //插入打分项目
                                $.queryService.insert("kpi_result_rating_item", kpi_result_rating_item);
                                rate_item_id_map.put(kpi_config_header__label_1, kpi_result_rating_item.get("id"));

                            }

                            kpi_config_detail.put("is_active", "Y")
                            kpi_config_detail.put("kpi_result_id", kpi_result_id)
                            kpi_config_detail.put("kpi_count", kpi_count)
                            kpi_config_detail.put("kpi_rating", kpi_rating)
                            //先用range1来判断是不是需要计算kpi分数
                            if (!common.isNullOrEmpty(kpi_config_detail.get("range1"))) {
                                kpi_ratio = kpiRatingRatio(kpi_ratio, kpi_config_detail, "range1");
                                kpi_config_detail.put("kpi_ratio", kpi_ratio)
                                logger.info("kpi_config_detail.kpi_ratio====:" + kpi_ratio);

                            }
                            kpi_config_detail.put("kpi_count_total", kpi_count_total)
                            kpi_config_detail.put("kpi_config_detail_id", kpi_config_detail.get("id"))
                            kpi_config_detail.put("kpi_rating_item_id", rate_item_id_map.get(kpi_config_header__label_1))
                            $.queryService.insert("kpi_result_detail", kpi_config_detail);

                        }
                    }

                    //后更新数据
                    common.afterDataProcess(kpi_config_header_after, lsp_data_with_id, tenantScriptEngine);

                    logmsg("lsp_data_with_id.json==============" + common.toJson(lsp_data_with_id))

                    //更新头表分数
                    if (kpi_result_rating_col_list.size() > 0) {
                        $.doInNewTransactionWithoutResult(function (status) {

                            queryService.update("kpi_result", lsp_data_with_id);
                        }, 15);

                    }


                }

            }

        }

    });
    logger.info("结束执行生成数据=====")

    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.success")
}


common.afterDataProcess = function (kpi_config_header_after, lsp_data_with_id, tenantScriptEngine) {
    kpi_config_header_after.forEach(function (after_row) {
        var after_formula = after_row.get("formula");
        var after_result_col = after_row.get("result_col");

        //根据头表已有字段替换公式字段
        lsp_data_with_id.entrySet().forEach(function (arg) {
            var paramName = arg.getKey().toString();
            var paramValue = arg.getValue();
            var paramValue_end = null;
            if (paramValue == null) {
                var paramValue_end = "null";
            } else {
                paramValue_end = paramValue.toString();
            }
            var regex = "\\b(" + paramName.toLowerCase() + ")\\b";

            after_formula = after_formula.replaceAll(regex.toString(), paramValue_end.toString());
        });

        logmsg("after_formula.after_formula==============" + after_formula);
        //调用js计算
        var after_calc_result = tenantScriptEngine.eval(after_formula);
        lsp_data_with_id.put(after_result_col, after_calc_result);
    });
}

function checkKpiRatingReuslt(kpi_count, kpi_count_total, kpi_config_detail, range_string, scriptEngine) {

    logmsg("checkKpiRatingReuslt.kpi_config_detaillabel==============" + kpi_config_detail.get("label1"))
    logmsg("checkKpiRatingReuslt.kpi_count==============" + kpi_count)
    logmsg("checkKpiRatingReuslt.kpi_count_total==============" + kpi_count_total)

    kpi_count_total_1 = kpi_count_total ? kpi_count_total : 1;
    kpi_count = kpi_count ? kpi_count : 0;
    var arg_map = common.hashMap();
    //设置公式参数
    arg_map.put("kpi_count_total", kpi_count_total_1)
    arg_map.put("kpi_count", kpi_count)
    //范围
    var range = kpi_config_detail.get(range_string);
    logmsg("checkKpiRatingReuslt.range==============" + range)

    if (kpi_config_detail.get(range_string).contains("%")) {

        range = range.replace("%", "");
    }
    // arg_map.put("range", range)
    //计算公式
    var formula = kpi_config_detail.get("formula")
    if (common.isNullOrEmpty(formula)) {
        formula = "kpi_count range"
    }
    //替换公式参数
    arg_map.entrySet().forEach(function (arg) {
        var paramName = arg.getKey().toString();

        var paramValue = arg.getValue();
        var var7 = null;

        if (paramValue == null) {
            var var7 = "null";
        } else {
            var7 = paramValue.toString();
        }
        logmsg("checkKpiRatingReuslt.var7==============" + var7)

        var regex = "\\b(" + paramName + ")\\b";
        logmsg("checkKpiRatingReuslt.regex==============" + regex.toString())

        formula = formula.replaceAll(regex.toString(), var7.toString());
    });
    // throw formula
    var calc_result = scriptEngine.eval(formula);
    formula = formula + range;
    logmsg("checkKpiRatingReuslt.formula==============" + formula)
    var compare_result = scriptEngine.eval(formula);
    var return_map = common.hashMap();
    return_map.put("compare_result", compare_result)
    return_map.put("calc_result", calc_result)
    return return_map;
}

function kpiRatingRatio(kpi_ratio, kpi_config_detail, range_string) {
    var percent_string = ""
    //
    if (kpi_config_detail.get(range_string).contains("%")) {
        kpi_ratio = kpi_ratio;
        percent_string = "%"
    }

    return kpi_ratio.toString() + percent_string;
}

function sformat(sString) {
    if (containsSqlKeywords(sString)) {
        throw "查询数据语句不正常"
    }
    sString = "select " + (sString);
    return sString;
}

function containsSqlKeywords(str) {
    var javaPattern = Java.type("java.util.regex.Pattern")
    var regex = "(?i)\\b(DROP|UPDATE|INSERT|DELETE|ALTER|TRUNCATE)\\b";
    return javaPattern.compile(regex).matcher(str).find();
}




function putRangeRating(kpi_config_detail, num) {
    var rangeCol = "range" + num
    var ratingCol = "rating" + num

    // logger.info("rangeCol=====:" + rangeCol);
    // logger.info("rating=====:" + ratingCol);

    var rangeData = kpi_config_detail.get(rangeCol);
    rangeData = rangeData ? rangeData : "";
    // logger.info("rangeData=====:" + rangeData);

    var ratingData = kpi_config_detail.get(ratingCol);
    ratingData = ratingData ? ratingData : 0;

    var resultData = ""
    if (rangeData != "" && ratingData != "") {
        resultData = ratingData + "\n" + rangeData;
    } else if (rangeData != "" && ratingData != "") {

    }
    // logger.info("ratingData=====:" + ratingData);
    //界面展示用
    kpi_config_detail.put("range" + num, resultData);
    //比较数据
    kpi_config_detail.put("range_number" + num, rangeData);
}