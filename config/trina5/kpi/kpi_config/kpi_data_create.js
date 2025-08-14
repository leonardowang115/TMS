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
    //logger.info("开始执行生成数据=====")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var tenantScriptEngine = queryService.getCurrentProject().getScriptEngine()
    //===循环增加处理记录====
    rows.forEach(function (kpiConfig) {

        common.createOneTypeKpiData(kpiConfig, $, tenantScriptEngine, queryService);

    });
    //logger.info("结束执行生成数据=====")

    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.success")
}
//生成kpi数据
common.createOneTypeKpiData = function (kpiConfig, $, tenantScriptEngine, queryService) {
    var BigDecimal = Java.type("java.math.BigDecimal")

    //sql用于查询分组统计数据，承运商、承运商类型、总数
    var sone1 = kpiConfig.get("sone1");

    //config id
    var kpi_config_id = kpiConfig.get("id");
    //config label 用于界面默认过滤条件
    var kpi_config_label = kpiConfig.get("label");
    //remark1固定备注
    var remark1 = kpiConfig.get("remark1");
    //logger.info("kpi_config_id=====" + kpi_config_id);
    //logger.info("kpi_config_label=====" + kpi_config_label);
    //查询为空时不做任何操作
    if (sone1 != null) {

        //格式化sql，添加select，并校验是否为ddl dml语句，如果是ddl dml语句报错
        if (!common.isNullOrEmpty(sone1)) {
            sone1 = sformat(sone1);
        }
        //根据config的sql查询分组统计数据，承运商、承运商类型、总数
        var data_list = common.arrayList();
        try {
            //logger.info("KPI配置查询=====" + sone1);
            data_list = $.queryService.jdbcTemplate.queryForList(sone1);
            //logger.info("data_list==全部统计数据结果==json===============" + common.toJson(data_list));

        } catch (error) {
            //logger.info("kpi_data_creat全部统计数据结果eerror=====:" + error);
        }


        //查询Header数据before
        var kpi_config_header_before = $.queryService.select("kpi_config_header")
            .eq("kpi_config_id", kpi_config_id)
            .eq("type", 'C001')
            .eq("is_before", true)
            .eq("is_after", false)
            .findAll();

        //查询Header数据after
        var kpi_config_header_after = $.queryService.select("kpi_config_header")
            .eq("kpi_config_id", kpi_config_id)
            .eq("type", 'C001')
            .eq("is_before", false)
            .eq("is_after", true)
            .findAll();

        //打分标准
        var kpi_config_header_rating = $.queryService.select("kpi_config_header")
            .eq("kpi_config_id", kpi_config_id)
            .eq("type", 'C002')
            .findAll();


        //查询关联的明细
        var kpi_config_detail_list = $.queryService.select("kpi_config_detail_query")
            .eq("kpi_config_id", kpi_config_id)
            .orderBy("location_num", true)
            .orderBy("sort_num", true)
            .findAll();

        //logger.info("kpi配置明细行数=====:" + kpi_config_detail_list.size());
        //logger.info("kpi配置明细行.json=====:" + common.toJson(kpi_config_detail_list));

        if (kpi_config_detail_list.size() > 0) {
            for (var j = 0; j < kpi_config_detail_list.length; j++) {
                //配置明细包含部分config header信息
                var kpi_config_detail = kpi_config_detail_list.get(j);

                //打分项目
                var kpi_config_header__label = kpi_config_detail.get("config_header__label");
                var kpi_config_header_id = kpi_config_detail.get("kpi_config_header_id");
                //遍历kpi_config_header_rating数据 获取打分标准赋值detail
                kpi_config_header_rating.forEach(function (header_rating) {
                    if (header_rating.get("id") == kpi_config_header_id) {
                        if (!common.isNullOrEmpty(header_rating.get("range1"))) {
                            //国内组件打分标准
                            putRangeRating(kpi_config_detail, "1");
                            putRangeRating(kpi_config_detail, "2");
                            putRangeRating(kpi_config_detail, "3");
                            putRangeRating(kpi_config_detail, "4");
                            putRangeRating(kpi_config_detail, "5");
                            putRangeRating(kpi_config_detail, "6");
                        }
                    }
                })

                var detailSone1List = null; //分子数据
                var kpi_count = 0;
                //公式
                //统计明细查询语句
                var detailSone1 = kpi_config_detail.get("sone1");
                //统计明细查询语句不为空时，
                if (!common.isNullOrEmpty(detailSone1)) {
                    if (detailSone1.contains("where")) {
                        detailSone1 = sformat(detailSone1); //格式化sql
                        detailSone1List = $.queryService.jdbcTemplate.queryForList(detailSone1);
                        if (detailSone1List.size() > 0) {
                            kpi_count = detailSone1List.get("kpi_count");
                        }
                        kpi_config_detail.put("sone1_list", detailSone1List);
                    }
                }


            }
        }
        logger.info("kpi_config_detail_list.json===取到打分项目之后==:" + common.toJson(kpi_config_detail_list));

        //before数据查询处理
        if (kpi_config_header_before.size() > 0) {
            kpi_config_header_before.forEach(function (header_before) {
                var header_sone = header_before.get("sone");
                var header_sall = header_before.get("sall");

                var header_sone_list = common.arrayList();
                var header_sall_list = common.arrayList();

                if (!common.isNullOrEmpty(header_sone)) {
                    header_sone = sformat(header_sone);
                    header_sone_list = $.queryService.jdbcTemplate.queryForList(header_sone);
                }
                if (!common.isNullOrEmpty(header_sall)) {
                    header_sall = sformat(header_sall);

                    header_sall_list = $.queryService.jdbcTemplate.queryForList(header_sall);
                }

                header_before.put("header_sone_list", header_sone_list);
                header_before.put("header_sall_list", header_sall_list);
            });

        }

        //header rating打分项目 select all处理
        kpi_config_header_rating.forEach(function (header_rating) {
            var header_select_all_list = common.arrayList(); //分母数据
            var header_select_sql = header_rating.get("sall");
            if (!common.isNullOrEmpty(header_select_sql)) {
                if (header_select_sql == '1' || header_select_sql == null) {
                    header_rating.put("sall", "1");
                } else if (header_select_sql.contains("where")) {
                    header_select_sql = sformat(header_select_sql); //格式化sql
                    header_select_all_list = $.queryService.jdbcTemplate.queryForList(detailSall1);
                }
            }
            header_rating.put("sall_list", header_select_all_list);

        })


        //遍历头表查询数据创建头表数据，按承运商分组
        if (data_list.size() > 0) {
            for (var i = 0; i < data_list.length; i++) {
                //单条承运商分组数据
                var lsp_data = data_list.get(i);
                //logger.info("lsp_data=====:" + lsp_data);
                lsp_data.put("kpi_config_id", kpi_config_id);
                lsp_data.put("label", kpi_config_label);
                lsp_data.put("remark1", remark1);
                var carrier = lsp_data.get("carrier_name"); //承运商
                //logger.info("carrier=====:" + carrier);

                var carrier_type = lsp_data.get("carrier_type"); //承运商类型
                //logger.info("carrier_type=====:" + carrier_type);

                //处理kpi_config_header_before 数据
                kpi_config_header_before.forEach(function (header_before) {
                    var result_count = 0
                    //logger.info("header_before.json=====:" + common.toJson(header_before));
                    //回写头表字段
                    var header_result_col = header_before.get("result_col");
                    //select one 用于查询按执行业务类型分组的数据
                    var header_sone_list = header_before.get("header_sone_list");
                    if (header_sone_list != null && header_sone_list.size() > 0) {
                        header_sone_list.forEach(function (header_sone) {
                            //承运商和类型相同
                            if (header_sone.get("carrier_name") == carrier
                                && header_sone.get("carrier_type") == carrier_type) {
                                result_count = header_sone.get(header_result_col);

                            }
                        });
                    }
                    //select all数据 用于回写类似当月总运单数据
                    var header_sall_list = header_before.get("header_sall_list");
                    if (header_sall_list != null && header_sall_list.size() > 0) {
                        //所有结果相同总数
                        result_count = header_sall_list.get(0).get(header_result_col);
                    }
                    //logger.info("header_result_col.json=====:" + header_result_col);
                    //logger.info("result_count.json=====:" + result_count);

                    //承运商result数据赋值
                    lsp_data.put(header_result_col, result_count);

                })

                //logger.info("lsp_data.json=====:" + common.toJson(lsp_data));

                // 插入kpi_result 
                var lsp_data_with_id = $.doInNewTransaction(function (status) {
                    $.queryService.insert("kpi_result", lsp_data);
                    return lsp_data;
                });

                //logger.info("kpi_result_id111=====:" + lsp_data_with_id.get("id"));
                //kpi result id
                var kpi_result_id = lsp_data_with_id.get("id");

                //根据 kpi_config_header_rating 打分节点 kpi result header构造 
                var kpi_result_rating_item_list = common.arrayList();
                kpi_config_header_rating.forEach(function (header_rating) {
                    var kpi_result_rating_item_map = common.hashMap();
                    kpi_result_rating_item_map.putAll(header_rating)
                    kpi_result_rating_item_map.put("kpi_config_header_id", header_rating.get("id"))
                    kpi_result_rating_item_map.remove("id");
                    kpi_result_rating_item_map.put("kpi_result_id", kpi_result_id)
                    //将头表放入
                    kpi_result_rating_item_map.put("kpi_result_data", lsp_data_with_id)
                    kpi_result_rating_item_map.put("label1", kpi_result_rating_item_map.get("label"))
                    kpi_result_rating_item_list.add(kpi_result_rating_item_map)
                })
                logger.info("kpi_result_rating_item_list.json=====:" + common.toJson(kpi_result_rating_item_list));

                //创建明细数据明细
                var kpi_result_detail_list = common.arrayList();
                if (kpi_config_detail_list.size()) {
                    kpi_config_detail_list.forEach(function (kpi_config_detail) {
                        var kpi_result_detail = common.hashMap();
                        kpi_result_detail.putAll(kpi_config_detail)
                        kpi_result_detail.put("kpi_config_detail_id", kpi_result_detail.get("id"));
                        kpi_result_detail.remove("id");
                        //明细项目问题车数
                        var kpi_count = 0;
                        //select one list 
                        var sone1_list = kpi_result_detail.get("sone1_list")
                        if (!common.isNullOrEmpty(sone1_list)) {
                            //获取问题数量打分
                            sone1_list.forEach(function (detailSone1) {
                                if (detailSone1.get("carrier_name") == carrier && detailSone1.get("carrier_type") == carrier_type) {
                                    kpi_count = detailSone1.get("kpi_count");
                                    kpi_count = kpi_count ? kpi_count : 0;
                                }
                            });
                        }
                        kpi_result_detail.put("kpi_count", kpi_count);
                        kpi_result_detail.put("kpi_result_id", kpi_result_id);

                        kpi_result_detail.put("is_active", "Y");
                        kpi_result_detail_list.add(kpi_result_detail)
                    })
                }


                //判断kpi result是否需要更新
                var kpi_result_rating_col_list = common.arrayList();

                //汇总打分指标的问题总数kpi_result_rating_item_list
                kpi_result_rating_item_list.forEach(function (rating_item) {
                    var rating_item_label = rating_item.get("label")
                    var result_col = rating_item.get("result_col")
                    //logger.info("rating_item_label=====:" + rating_item_label);

                    var kpi_count = new BigDecimal(0)
                    var kpi_count_total = new BigDecimal(1)
                    kpi_result_detail_list.forEach(function (kpi_result_detail) {

                        var config_label1 = kpi_result_detail.get("label1")
                        if (config_label1 == rating_item_label) {
                            kpi_count = kpi_count.add(new BigDecimal(kpi_result_detail.get("kpi_count")))
                        }

                    })
                    rating_item.put("kpi_count", kpi_count)
                    //计算kpi_count_total
                    var sall = rating_item.get("sall")
                    if (rating_item.containsKey("sall_list")) {
                        var sall_list = rating_item.get("sall_list")
                        if (sall_list != null && sall_list.size() > 0) {

                        } else if (sall_list != null && sall_list.size() == 0) {
                            if (sall == "1") {
                                kpi_count_total = new BigDecimal(1)
                            } else {
                                if (lsp_data_with_id.containsKey("sall")) {
                                    kpi_count_total = new BigDecimal(lsp_data_with_id.get("sall"))
                                }
                            }
                        }

                    }
                    rating_item.put("kpi_count_total", kpi_count_total)
                    //处理打分
                    if (!common.isNullOrEmpty(rating_item.get("range1"))) {
                        //logger.info("KPI是范围标准=====");

                        if (!common.isNullOrEmpty(kpi_count)) {
                            kpi_count = 0;
                        }
                        var check_num = 1;
                        if (!common.isNullOrEmpty(rating_item.get("formula"))) {

                            for (var index = 6; index > 0; index--) {
                                var check_col_prefix = "range";
                                var rating_col_prefix = "rating";
                                var check_col = check_col_prefix + check_num.toString();
                                var rating_col = rating_col_prefix + check_num.toString();
                                //判断是否满足条件
                                var checkResult = common.checkKpiRatingReuslt(kpi_count, kpi_count_total, rating_item, check_col, tenantScriptEngine);
                                //logger.info("KPI是范围标准==checkResult.json===" + common.toJson(checkResult));

                                //满足条件打分并跳出
                                if (checkResult.get("compare_result")) {
                                    kpi_rating = rating_item.get(rating_col);
                                    kpi_ratio = checkResult.get("calc_result");
                                    break;
                                }
                                check_num = check_num + 1;
                            }

                            //logger.info("kpi_rating 分数=====:" + kpi_rating);

                            rating_item.put("kpi_rating", kpi_rating);
                            rating_item.put("kpi_ratio", kpi_ratio);

                            //result分数赋值
                            lsp_data_with_id.put(result_col, kpi_rating);
                            kpi_result_rating_col_list.add(result_col);

                            //插入打分项目
                            $.queryService.insert("kpi_result_rating_item", rating_item);
                        }

                    } else {
                        //logger.info("KPI不是范围标准=====");
                        var kpi_rating = new BigDecimal(0)
                        var kpi_ratio = new BigDecimal(0)
                        //不是范围标准
                        if (!common.isNullOrEmpty(kpi_count)) {
                            kpi_count = 0;
                        }
                        if (!common.isNullOrEmpty(rating_item.get("formula"))) {

                            var checkResult = common.checkKpiRatingReuslt(kpi_count, kpi_count_total, rating_item, null, tenantScriptEngine);
                            //logger.info("checkResult.toJson=====:" + common.toJson(checkResult));

                            kpi_rating = checkResult.get("calc_result")
                            kpi_ratio = checkResult.get("calc_result")
                            //logger.info("kpi_rating 分数=====:" + checkResult.get("calc_result"));
                            kpi_rating = new BigDecimal(kpi_rating)
                            if (kpi_rating.compareTo(new BigDecimal(0)) < 0) {
                                kpi_rating = new BigDecimal(0)
                            }



                            //result分数赋值
                            lsp_data_with_id.put(result_col, kpi_rating);
                            kpi_result_rating_col_list.add(result_col);


                        }
                        rating_item.put("kpi_rating", kpi_rating);
                        rating_item.put("kpi_ratio", kpi_count);
                        //插入打分项目
                        $.queryService.insert("kpi_result_rating_item", rating_item);
                    }

                })


                //更新detail分数和比例
                kpi_result_detail_list.forEach(function (resutl_detail) {
                    var config_label1 = resutl_detail.get("label1")
                    kpi_result_rating_item_list.forEach(function (rate_item) {
                        var label = rate_item.get("label");
                        if (config_label1 == label) {
                            resutl_detail.put("kpi_rating", rate_item.get("kpi_rating"));
                            resutl_detail.put("kpi_ratio", rate_item.get("kpi_ratio"));
                            resutl_detail.put("kpi_rating_item_id", rate_item.get("id"));

                        }
                    })

                    $.queryService.insert("kpi_result_detail", resutl_detail);

                })


                //后更新数据
                common.afterDataProcess(kpi_config_header_after, lsp_data_with_id, tenantScriptEngine);

                logmsg("lsp_data_with_id.json==============" + common.toJson(lsp_data_with_id));

                //更新头表分数
                if (kpi_result_rating_col_list.size() > 0) {
                    $.doInNewTransactionWithoutResult(function (status) {
                        queryService.update("kpi_result", lsp_data_with_id);
                    }, 15);

                }


            }

        }

    }
}
//汇总逻辑
common.afterDataProcess = function (kpi_config_header_after, lsp_data_with_id, tenantScriptEngine) {
    kpi_config_header_after.forEach(function (after_row) {
        var after_formula = after_row.get("formula");
        var after_result_col = after_row.get("result_col");
        if (!common.isNullOrEmpty(after_formula)) {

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
        }
    });
}


common.checkKpiRatingReuslt = function (kpi_count, kpi_count_total, kpi_config_header, range_string, scriptEngine) {


    logmsg("checkKpiRatingReuslt.kpi_count==============" + kpi_count)
    logmsg("checkKpiRatingReuslt.kpi_count_total==============" + kpi_count_total)

    kpi_count_total_1 = kpi_count_total ? kpi_count_total : 1;
    kpi_count = kpi_count ? kpi_count : 0;
    var arg_map = common.hashMap();
    //设置公式参数
    arg_map.put("kpi_count_total", kpi_count_total_1)
    arg_map.put("kpi_count", kpi_count)
    arg_map.putAll(kpi_config_header)
    //范围
    if (range_string != null) {
        var range = kpi_config_header.get(range_string);
        logmsg("checkKpiRatingReuslt.range==============" + range)
        var percent_endstring = ""
        if (kpi_config_header.get(range_string).contains("%")) {

            range = range.replace("%", "");
            percent_endstring = "%"
        }
    }

    kpi_config_header.get("kpi_result_data").entrySet().forEach(function (kpi_result) {
        var paramName = "kpi_result__" + kpi_result.getKey().toString()
        var paramValue = kpi_result.getValue();
        arg_map.put(paramName, paramValue)
    })
    logmsg("checkKpiRatingReuslt.arg_map==============" + common.toJson(arg_map))

    // arg_map.put("range", range)
    //计算公式
    var formula = kpi_config_header.get("formula")

    //替换公式参数
    arg_map.entrySet().forEach(function (arg) {
        var paramName = arg.getKey().toString().toLowerCase();

        var paramValue = arg.getValue();
        var var7 = null;

        if (paramValue == null) {
            var var7 = "null";
        } else {
            var7 = paramValue.toString();
        }
        // logmsg("checkKpiRatingReuslt.var7==============" + var7)

        var regex = "\\b(" + paramName + ")\\b";
        // logmsg("checkKpiRatingReuslt.regex==============" + regex.toString())

        formula = formula.replaceAll(regex.toString(), var7.toString());
    });

    // throw formula
    logmsg("checkKpiRatingReuslt.formula==============" + formula)
    var return_map = common.hashMap();

    var calc_result = scriptEngine.eval(formula);
    if (percent_endstring == "%") {
        calc_result = calc_result + percent_endstring
    }
    if (range_string != null) {

        formula = formula + range;
        formula = replaceFormula(formula)
        logmsg("checkKpiRatingReuslt.formula==============" + formula)

        var compare_result = scriptEngine.eval(formula);
        return_map.put("compare_result", compare_result)//和范围比较结果

    }
    logmsg("checkKpiRatingReuslt.formula=range=============" + formula)
    logmsg("checkKpiRatingReuslt.formula=calc_result=============" + calc_result)




    return_map.put("calc_result", calc_result)//比例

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

//格式化sql
function sformat(sString) {
    if (containsSqlKeywords(sString)) {
        throw "查询数据语句不正常"
    }
    sString = "select " + (sString);
    return sString;
}
//校验sql
function containsSqlKeywords(str) {
    var javaPattern = Java.type("java.util.regex.Pattern")
    var regex = "(?i)\\b(DROP|UPDATE|INSERT|DELETE|ALTER|TRUNCATE)\\b";
    return javaPattern.compile(regex).matcher(str).find();
}

function replaceFormula(str) {
    var javaPattern = Java.type("java.util.regex.Pattern")
    var regex = "(?<![<=>])=(?![<=>])";
    return javaPattern.compile(regex).matcher(str).replaceAll("==");
}



//打分标准赋值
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