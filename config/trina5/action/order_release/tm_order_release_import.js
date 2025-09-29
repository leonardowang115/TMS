function logmsg(msg) {
    common.getLogger("**********tm_order_release_import.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
/**
* 国际组件运输订单导入
* 描述: 1、国际组件运输订单导入, 根据导入车辆数判断生成的订单。只有新增，无修改。
* @param $
* @auth hss 20250310
*/
actions.tm_cmbu_oversea_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际组件运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var check_map=common.hashMap()
    var liaojianBaseDataAcSetMap = common.hashMap();
    var liaojianBaseDataCostCenterMap = common.hashMap();
    var liaojianBaseData1 = $.queryService.select("md_base_data").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").isNull("is_active").eq("execute_bu","CMBU").findAll();
    var liaojianBaseData2 = $.queryService.select("md_base_data").eq("query_type","CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER").isNull("is_active").eq("execute_bu","CMBU").findAll();
    var liaojianDestNameSet = new java.util.HashSet();
    for (var mbdi = 0; mbdi < liaojianBaseData1.length; mbdi++) {
      if (!common.isNullOrEmpty(liaojianBaseData1[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData1[mbdi].des)) {
        liaojianBaseDataAcSetMap.put(liaojianBaseData1[mbdi].sou1, liaojianBaseData1[mbdi].des);
        liaojianDestNameSet.add(liaojianBaseData1[mbdi].sou1);
      }
    }
    for (var mbdi = 0; mbdi < liaojianBaseData2.length; mbdi++) {
      if (!common.isNullOrEmpty(liaojianBaseData2[mbdi].sou2) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].des)) {
        liaojianBaseDataCostCenterMap.put(liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
      }
    }
    //对数据进行循环操作
    var clearing_company_code_list=$.queryService.select("md_clearing_company_query").findAll("code");
    var insertList = common.arrayList();//插入数据
     for (var i = 0; i < rows.length; i++) {
        var number = i+2;
        var row=rows[i].header //头数据
        if(row.vehicle_demand<=0){
           var args= [number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.vehicle_demand", args, "默认内容");
        }

        if(row.order_type!="国际组件" && row.order_type!="国际料件"){
            var args= [number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.order_type", args, "默认内容");
        }
         if (!common.isNullOrEmpty(row.clearing_company)) {
             var flag=false
             clearing_company_code_list.forEach(function (clearing_company_code){
                 if(row.clearing_company==clearing_company_code.code){
                     flag=true
                 }
             })
             if(!flag){
                 throw "填写的结算公司["+ row.clearing_company +"]有误，请填写正确的结算公司"
             }
         }
         //250928 gaoyang 增加CMBU料件业务相关校验
         var isNoTumCFlag = false;
         var isCIncoTerm = false;
         if (row.inco_term.toString().toUpperCase().indexOf('C') == 0) {
          isCIncoTerm = true;
         }
         if (row.order_type=="国际料件" && row.clearing_company != 'TUM' && row.clearing_company != 'TUS' && isCIncoTerm) {
           //非TUM/TUS的C条款料件业务，下述称泰越工厂业务
           isNoTumCFlag=true;
         }
         if (row.order_type=="国际料件") {
           //1、成本中心不能为空，且非泰越工厂业务的成本中心不能为0
           if (common.isNullOrEmpty(row.cost_center)) {
             //料件业务的成本中心不能为空
             throw '料件业务的成本中心不能为空'
           }else {
             if (!isNoTumCFlag && row.cost_center == '0') {
               //非泰越工厂业务的成本中心不能为0
               throw '仅[非TUM/TUS的C条款料件业务]的成本中心可以为0，其他料件业务的成本中心不可填0'
             }
           }
           //2、C条款的目的地必须和参数配置保持一致；泰越工程业务的物料信息必须和参数配置保持一致
           if (isCIncoTerm) {
             //C条款目的地必填且为参数配置
             if (common.isNullOrEmpty(row.dest__name)) {
               throw 'C条款的料件业务的目的地不能为空';
             }
             if (!liaojianBaseDataAcSetMap.get(row.dest__name)) {
               throw 'C条款的料件业务的目的地必须填写'+liaojianDestNameSet+'中的一个';
             }
           }
           if (isNoTumCFlag) {
             if (common.isNullOrEmpty(row.goods_info)) {
               throw '[非TUM/TUS的C条款料件业务]的物料信息不能为空'
             }else {
               if (!liaojianBaseDataCostCenterMap.get(row.goods_info)) {
                 throw '物料维护['+ row.goods_info +']错误'
               }
             }
           }
         }

        //当订单类型为国际组件时，物料编码需为具体的物料，当订单类型非国际组件时，物料编码为四级分类
        if (row.order_type!="国际料件") {
          if(!common.isNullOrEmpty(row.goods_info)){
            var linesM;
            var selects = $.queryService.select("md_product_query");
            if(row.order_type!="国际组件"){
              linesM = selects.eq("category4",row.goods_info).count();
            }else{
              linesM = selects.eq("code",row.goods_info).count();
            }
            if(linesM==0){
              var args= [number,row.goods_info];
              throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.product", args, "默认内容");
            }
          }
        }
        //箱型
        if (common.isNullOrEmpty(row.equipment)) {
            throw '箱型为空'
        } else {
            //基础数据校验
            var check_list = common.arrayList();
            if (!check_map[row.equipment]) {
                //没有此类数据
                check_map[row.equipment] = $.queryService.select("md_equipment_box_query").eq("name", row.equipment).findAll();
            }
            check_list = check_map[row.equipment];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == row.equipment) {
                    row.equipment_id = check_list[n].id
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的箱型:' + row.equipment
            }
        }
     //如果成本中心等于空，才进行匹配
     if(common.isNullOrEmpty(row.cost_center)){
            var cost_center = '';
            var sales_area_check_list = common.arrayList();
            if (!check_map.sales_area) {
                var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
                check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
            }
            sales_area_check_list = check_map.sales_area;
            for (var k = 0; k < sales_area_check_list.length; k++) {
                if (sales_area_check_list[k].sou1 == row.sales_area) {
                    if (common.isNullOrEmpty(sales_area_check_list[k].sou2)) {
                        cost_center = sales_area_check_list[k].des;
                        logmsg("====成本中心为1"+cost_center)
                    }else {
                        if (sales_area_check_list[k].sou2 == row.channel) {
                            // sou2不为空时
                            cost_center = sales_area_check_list[k].des;
                            break;
                        }
                    }
                }
            }
            row.cost_center=cost_center
            logmsg("====成本中心为2"+cost_center)
        }else {
          var checkCostCenterList = $.queryService.select("md_base_data").eq("query_type","COST_CENTER_TO_CC_TYPE").isNull("is_active").eq("execute_bu","CMBU").eq("sou1", row.cost_center).findAll();
          if (checkCostCenterList.length <= 0) {
            throw "填写的成本中心["+ row.cost_center +"]有误，请填写正确的成本中心"
          }
        }
         //销售区域、销售类型为小写，需要转成大写并展示
         var channelStr = row.channel.toUpperCase();
         var salesArea = row.sales_area.toUpperCase();
         row.put("channel",channelStr);
         row.put("sales_area",salesArea);
         //查询起始点、目的地联系人
         if(!common.isNullOrEmpty(row.source_location_id)){
         var orgC =$.queryService.select("md_contact").eq("location_id",row.source_location_id).findAll();
            row.put("source_location_contact_id",orgC.size()==0?"":orgC.get(0).id);//提货点联系人
            row.put("source_location_contact",orgC.size()==0?"":orgC.get(0).name);
            row.put("source_location_contact_phone",orgC.size()==0?"":orgC.get(0).phone);
         }
       if(!common.isNullOrEmpty(row.dest_location_id)){
            var destC =$.queryService.select("md_contact").eq("location_id",row.dest_location_id).findAll();
            row.put("dest_location_contact_id",destC.size()==0?"":destC.get(0).id);
            row.put("dest_location_contact",destC.size()==0?"":destC.get(0).name);
            row.put("dest_location_contact_phone",destC.size()==0?"":destC.get(0).phone);
       }

         //根据车辆需求数生成订单数量
         for(var j=0 ;j < row.vehicle_demand; j++){
             var map = common.hashMap();
             map.putAll(row)
             if(j!=0){
                 map.put("pallets",0)
                 map.put("qty",0)
                 map.put("power",0)
                 map.put("weight",0)
                 map.put("volume",0)
             }
             insertList.add(map)
         }
     }

     $.queryService.batchInsert("tm_order_release",insertList);

         //按照提单号分组
         var bl_no_map = insertList.stream().collect(Collectors.groupingBy(function (row) {
            return row.bl_no
         }));
        bl_no_map.forEach(function (key, list) {
            var order_release_id_list = common.arrayList()
            list.forEach(function (item) {
                order_release_id_list.add(item.id)
            })
            var is_rate_bs_list = $.queryService.select("tm_order_release").eq("bl_no", key).notIn("id", order_release_id_list).findAll("is_rate_bs")
            if (is_rate_bs_list.length <= 0) {
                $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                    .set("is_rate_bs", "1").update()
            } else {
                var flag = true
                is_rate_bs_list.forEach(function (rate_bs) {
                    if (rate_bs.is_rate_bs == "1") {
                        flag = false
                    }
                })
                if (flag) {
                    $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                        .set("is_rate_bs", "1").update()
                }
            }
        })
}


/**
* 国内组件运输订单导入
* 描述: 1、国际组件运输订单导入, 根据导入车辆数判断生成的订单。只有新增，无修改。
* @param $
* @auth hss 20250310
*/
actions.tm_cmbu_inland_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国内组件运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var check_map=common.hashMap()
    var repeat_message=""
    //校验重复委托书号
    repeat_message=common.tm_check_bl_no_repeat_for_cmbu_inland($, rows, check_map)
    var insertList = common.arrayList();//插入数据
    var clearing_company_code_list=$.queryService.select("md_clearing_company_query").findAll("code");
    var business_type_list=$.queryService.select("choice").eq("category","business_type_cmbu").findAll("value","seq","label")
    if(rows[0].execute_bu=='MMBU'){
        business_type_list=$.queryService.select("choice").eq("category","business_type_mmbu").findAll("value","seq","label")
    }
    for (var i = 0; i < rows.length; i++) {
        var number = i+2;
        var row=rows[i].header //头数据
        if(row.vehicle_demand<=0){
           var args= [number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.vehicle_demand", args, "默认内容");
        }

          //判断总功率
         if(common.isNullOrEmpty(row.power) || row.power==0){
            if(row.single_power>0 && row.qty>0){
               row.power = row.single_power * row.qty;
            }
        }
        if (!common.isNullOrEmpty(row.clearing_company)) {
            var flag=false
            clearing_company_code_list.forEach(function (clearing_company_code){
                if(row.clearing_company==clearing_company_code.code){
                    flag=true
                }
            })
            if(!flag){
                throw "填写的结算公司["+ row.clearing_company +"]有误，请填写正确的结算公司"
            }
        }
        if (!common.isNullOrEmpty(row.business_type)) {
            var flag=false
            business_type_list.forEach(function (business_type){
                if(row.business_type==business_type.value){
                    flag=true
                }
            })
            if(!flag){
                throw "填写的业务类型["+ row.business_type +"]有误，请填写正确的业务类型"
            }
        }
        //如果成本中心等于空，才进行匹配
        if(common.isNullOrEmpty(row.cost_center)){
            var cost_center = '';
            var sales_area_check_list = common.arrayList();
            if (!check_map.sales_area) {
                var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
                check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
            }
            sales_area_check_list = check_map.sales_area;
            for (var k = 0; k < sales_area_check_list.length; k++) {
                if (sales_area_check_list[k].sou1 == row.sales_area) {
                    if (common.isNullOrEmpty(sales_area_check_list[k].sou2)) {
                        cost_center = sales_area_check_list[k].des;
                    }else {
                        if (sales_area_check_list[k].sou2 == row.channel) {
                            // sou2不为空时
                            cost_center = sales_area_check_list[k].des;
                            break;
                        }
                    }
                }
            }
            row.cost_center=cost_center
        }else {
          var checkCostCenterList = $.queryService.select("md_base_data").eq("query_type","COST_CENTER_TO_CC_TYPE").isNull("is_active").eq("execute_bu","CMBU").eq("sou1", row.cost_center).findAll();
          if (checkCostCenterList.length <= 0) {
            throw "填写的成本中心["+ row.cost_center +"]有误，请填写正确的成本中心"
          }
        }
           //销售区域、销售类型为小写，需要转成大写并展示
           var channelStr = common.isNullOrEmpty(row.channel)?'':row.channel.toUpperCase();
           var salesArea = common.isNullOrEmpty(row.sales_area)?'':row.sales_area.toUpperCase();
           row.put("channel",channelStr);
           row.put("sales_area",salesArea);
        //查询起始点、目的地联系人
        if(!common.isNullOrEmpty(row.source_location_id)){
            var orgC =$.queryService.select("md_contact").eq("location_id",row.source_location_id).findAll();
               row.put("source_location_contact_id",orgC.size()==0?"":orgC.get(0).id);//提货点联系人
               row.put("source_location_contact",orgC.size()==0?"":orgC.get(0).name);
               row.put("source_location_contact_phone",orgC.size()==0?"":orgC.get(0).phone);
            }
          if(!common.isNullOrEmpty(row.dest_location_id)){
               var destC =$.queryService.select("md_contact").eq("location_id",row.dest_location_id).findAll();
               row.put("dest_location_contact_id",destC.size()==0?"":destC.get(0).id);
               row.put("dest_location_contact",destC.size()==0?"":destC.get(0).name);
               row.put("dest_location_contact_phone",destC.size()==0?"":destC.get(0).phone);
          }
          //处理客户信息
          if(common.isNullOrEmpty(row.customer_id) && !common.isNullOrEmpty(row.customer__name)){
            row.customer_name = row.customer__name;
          }
         //根据车辆需求数生成订单数量
         for(var j=0 ;j < row.vehicle_demand; j++){
             var map = common.hashMap();
             map.putAll(row)
             if(j!=0){
                 map.put("pallets",0)
                 map.put("qty",0)
                 map.put("power",0)
                 map.put("weight",0)
                 map.put("volume",0)
             }
             insertList.add(map)
         }
     }

     $.queryService.batchInsert("tm_order_release",insertList);
     if(common.isNullOrEmpty(repeat_message)){
         response.message = '导入完成'
     }else{
         response.message = '导入完成,'+repeat_message
     }
}


//支架国内订单导入功能
actions.tm_inland_order_release_import = function ($, ns, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("=====支架国内订单导入数据为" + common.toJson(rows))
    var row;
    var message = '';
    var check_map = common.hashMap()
    if(rows.size()<=0){
        throw '导入文件为空或者模板错误,请检查'
    }
    //先校验此次导入的委托书号不能和库里已有的重复
    common.tm_check_bl_no_repeat($, rows, check_map)
    for (var i = 0; i < rows.length; i++) {
        row = rows[i].header
        var flag = true
        //校验参数
        try {
            var list = common.tm_check_tms_order_release_import($, row, check_map)
            logmsg("=====生成的列表为" + common.toJson(list))
        } catch (e) {
            message += "第" + (i + 2) + "行数据中" + e + ";"
            flag = false
        }
        if (flag) {
            list.forEach(function (item) {
                item.order_no = $.businessNumberService.generateByCode("order_release_no");
                item.execute_bu = 'TBU'
                $.queryService.insert("tm_order_release", item)
            })
            //按照提单号分组
            var bl_no_map = list.stream().collect(Collectors.groupingBy(function (row) {
                return row.bl_no
            }));
            bl_no_map.forEach(function (key, list) {
                var order_release_id_list = common.arrayList()
                list.forEach(function (item) {
                    order_release_id_list.add(item.id)
                })
                var is_rate_bs_list = $.queryService.select("tm_order_release").eq("bl_no", key).notIn("id", order_release_id_list).findAll("is_rate_bs")
                if (is_rate_bs_list.length <= 0) {
                    $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                        .set("is_rate_bs", "1").update()
                } else {
                    var flag = true
                    is_rate_bs_list.forEach(function (rate_bs) {
                        if (rate_bs.is_rate_bs == "1") {
                            flag = false
                        }
                    })
                    if (flag) {
                        $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                            .set("is_rate_bs", "1").update()
                    }
                }
            })

        }

    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}
//校验委托书号库里是否已存在
common.tm_check_bl_no_repeat = function ($, rows, check_map) {
    var message = ""
    var bl_no_map = common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i].header
        if (!common.isNullOrEmpty(row.bl_no)) {
            if (bl_no_map[row.bl_no] == null) {
                bl_no_map.put(row.bl_no, "1")
            } else {
                throw '第' + (i + 1) + "行的委托书号:" + row.bl_no + "重复;"
            }
        }
        try {
            if (!common.isNullOrEmpty(row.bl_no)) {
                var check_list = common.arrayList()
                if (!check_map["委托书号"]) {
                    //没有此类数据
                    check_map["委托书号"] = common.hashMap()
                }
                if (!check_map["委托书号"][row.bl_no]) {
                    //没有此类数据
                    var sql="select DISTINCT tms.order_no from tri_tm_order_release tms join tri_tm_shipment sp ON tms.id =sp.order_release_id  WHERE sp.complete_status!='CLOSED' and tms.bl_no='"+row.bl_no+"'";
                    var list=$.jdbcTemplate.queryForList(sql);
                    check_map["委托书号"][row.bl_no] = list
                }
                check_list = check_map["委托书号"][row.bl_no]
                if (check_list.size()) {
                    throw '第' + (i + 1) + "行的委托书号:" + row.bl_no + "已存在;"
                }
            }
        } catch (e) {
            message += e
        }
    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    }


}
common.tm_check_bl_no_repeat_for_cmbu_inland = function ($, rows, check_map) {
    var message = ""
    var bl_no_map = common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i].header
        if (!common.isNullOrEmpty(row.bl_no)) {
            if (bl_no_map[row.bl_no] == null) {
                bl_no_map.put(row.bl_no, "1")
            } else {
                message+= '第' + (i + 1) + "行的委托书号:" + row.bl_no + "重复;"
            }
        }
        try {
            if (!common.isNullOrEmpty(row.bl_no)) {
                var check_list = common.arrayList()
                if (!check_map["委托书号"]) {
                    //没有此类数据
                    check_map["委托书号"] = common.hashMap()
                }
                if (!check_map["委托书号"][row.bl_no]) {
                    //没有此类数据
                    var sql="select DISTINCT tms.order_no from tri_tm_order_release tms  WHERE  tms.bl_no='"+row.bl_no+"'";
                    var list=$.jdbcTemplate.queryForList(sql);
                    check_map["委托书号"][row.bl_no] = list
                }
                check_list = check_map["委托书号"][row.bl_no]
                if (check_list.size()) {
                    message+= '第' + (i + 1) + "行的委托书号:" + row.bl_no + "已存在;"
                }
            }
        } catch (e) {
            message += e
        }
    }
    return message


}
//校验数据是否正确
common.tm_check_tms_order_release_import = function ($, row, check_map) {
    var item_list = common.arrayList()
    //共同校验
    common.tm_common_check_or_import($, row, check_map)

    if (row.order_type.indexOf("国内")>=0) {
          //如果等于杂项业务，则需要成本工作
            if(row.business_type.indexOf("杂项")>=0){
                if (common.isNullOrEmpty(row.budget_number) || common.isNullOrEmpty(row.cost_center)) {
                    throw '业务类型为杂项，成本中心和预算号不能为空'
                }
            }
        //报价方式
        if (!common.isNullOrEmpty(row.quotation_form)) {
            if (row.quotation_form == '物流招标' || row.quotation_form == '物流竞价') {
                row.quotation_form = (row.quotation_form == '物流招标') ? "1" : "6"
            } else {
                throw '国内报价形式只能为物流招标或物流竞价'
            }
        }

        //收货地点
        if (!common.isNullOrEmpty(row.dest_location_name)) {
            var check_list = common.arrayList();
            if (!check_map[row.dest_location_name]) {
                //没有此类数据
                check_map[row.dest_location_name] = $.queryService.select("md_location_with_contact_query").eq("name", row.dest_location_name).findAll();
            }
            check_list = check_map[row.dest_location_name];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == row.dest_location_name) {
                    row.dest_location_id = check_list[n].id
                    row.dest_location_postal = check_list[n].postal_code
                    row.dest_location_country = check_list[n].country
                    row.dest_location_province = check_list[n].province
                    row.dest_location_city = check_list[n].city
                    row.dest_location_district = check_list[n].district
                    row.dest_location_description = check_list[n].description
                    row.dest_location_contact_id=check_list[n].contact__id
                    row.dest_location_contact=check_list[n].contact__name
                    row.dest_location_contact_phone=check_list[n].contact__phone
                    check_flag = false;

                    break;
                }
            }
            if (check_flag) {
                throw '填写了无效的收货地点:' + row.dest_location_name
            }

        } else {
            throw '收货地点为空'
        }
        //委托书号
        if (common.isNullOrEmpty(row.bl_no)) {
            throw '委托书号为空'
        }
        //业务类型
        if (common.isNullOrEmpty(row.business_type)) {
            throw '业务类型为空'
        } else {
            var check_list = common.arrayList();
            if (!check_map.inland_business_type) {
                //没有此类数据
                check_map.inland_business_type = $.queryService.select("md_base_data").eq("query_type", "tm_inland_business_type").findAll();
            }
            check_list = check_map.inland_business_type;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].sou1 == row.business_type) {
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '业务类型填写错误:' + row.business_type
            }
        }
        //货物信息
        if (common.isNullOrEmpty(row.goods_info)) {
            throw '货物信息为空'
        }
         //放货时间
        if (common.isNullOrEmpty(row.arrange_date)) {
            throw '放货时间不能为空'
        }
        //车型
        if (common.isNullOrEmpty(row.equipment)) {
            throw '车型为空'
        } else {
            //基础数据校验
            var check_list = common.arrayList();
            if (!check_map[row.equipment]) {
                //没有此类数据
                check_map[row.equipment] = $.queryService.select("md_equipment_truck_query").eq("name", row.equipment).findAll();
            }
            check_list = check_map[row.equipment];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == row.equipment) {
                    row.equipment_id = check_list[n].id
                    check_flag = false;
                    break;
                }
            }
            if (check_flag || row.equipment.indexOf("飞翼车")>=0) {
                throw '填写了无效的车型:' + row.equipment
            }
        }
        //运输方式
        if (!common.isNullOrEmpty(row.transport_mode)) {
            var check_list = common.arrayList();
            if (!check_map.transport_mode) {
                //没有此类数据
                check_map.transport_mode = $.queryService.select("choice").eq("category", "transport_mode_for_tbu").findAll();
            }
            check_list = check_map.transport_mode;
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].label == row.transport_mode) {
                    row.transport_mode=check_list[n].value
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '运输方式填写错误:' + row.transport_mode
            }
        } else {
            throw '运输方式为空'
        }
        //项目经理确认
        if (!common.isNullOrEmpty(row.project_manager)){
            //项目经理不为空时
            var manage_list= $.queryService.select("choice").eq("category", "user_id").eq("label",row.project_manager).findAll("value");
            if (manage_list.length){
                row.project_manager=manage_list[0].value
            }else {
                //使用姓名查不到使用工号查
                manage_list= $.queryService.select("choice").eq("category", "user_id").eq("value","DEFAULT."+row.project_manager).findAll("value");
                if (manage_list.length){
                    row.project_manager=manage_list[0].value
                }else{
                    throw '填写了无效的项目经理:' + row.project_manager
                }
            }
        }
        //国内费率匹配
        common.tm_inland_rate_mate($,row,check_map,false)
        //按照车辆数,生成对应条数的订单数据
        logmsg("=====车辆需求数量为" + row.vehicle_demand)
        if (common.isNullOrEmpty(row.vehicle_demand)) {
            row.vehicle_demand = 1
        }

        for (var j = 0; j < row.vehicle_demand; j++) {
            logmsg("======j为" + j + "时row为" + common.toJson(row))
            var insert_map=common.hashMap()
            insert_map.putAll(row);
            item_list.add(insert_map)
        }
    } else if (row.order_type.indexOf("国际")>=0) {

    }
    logger.info("333313=="+common.toJson(item_list))

    return item_list
}
//订单导入公共方法
common.tm_common_check_or_import = function ($, row, check_map) {
    //销售类型
    //结算公司
    if (common.isNullOrEmpty(row.clearing_company)) {
        if (!check_map["默认结算公司"]) {
            //没有此类数据
            check_map["默认结算公司"] = $.queryService.select("md_base_data").eq("query_type","DEFAULT_CLEARING_COMPANY").findAll();
        }
        row.clearing_company = check_map["默认结算公司"][0].des
    } else {
        var check_list = common.arrayList();
        if (!check_map.erp_id) {
            //没有此类数据
            check_map.erp_id = $.queryService.select("md_clearing_company_query").findAll();
        }
        check_list = check_map.erp_id;
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].code == row.clearing_company) {
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的结算公司:' + row.clearing_company
        }
    }

    //预计提货时间
    if (common.isNullOrEmpty(row.early_pickup_date)) {
        throw '预计提货时间不能为空'
    }
    //项目容量total_mw
    if (!common.isNullOrEmpty(row.total_mw) && isNaN(row.total_mw)) {
        throw '项目容量必须为数字'
    }
    //项目容量project_size
    if (!common.isNullOrEmpty(row.project_size) && isNaN(row.project_size)) {
        throw '项目容量必须为数字'
    }
    //项目编号
    if (!common.isNullOrEmpty(row.project_code)) {
        var check_list = common.arrayList();
        if (!check_map[row.project_code]) {
            //没有此类数据
            check_map[row.project_code] = $.queryService.select("md_project").eq("project_code", row.project_code).findAll();
        }
        check_list = check_map[row.project_code];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].project_code == row.project_code) {
                row.project_name = common.isNullOrEmpty(check_list[n].description) ? check_list[n].project_name : check_list[n].description
                row.project_id=check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的项目:' + row.project_code
        }
    }
    //提货地点
    if (!common.isNullOrEmpty(row.source_location_name)) {
        var check_list = common.arrayList();
        if (!check_map[row.source_location_name]) {
            //没有此类数据
            check_map[row.source_location_name] = $.queryService.select("md_location_with_contact_query").eq("name", row.source_location_name).findAll();
        }
        check_list = check_map[row.source_location_name];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == row.source_location_name) {
                row.source_location_id = check_list[n].id
                row.source_location_postal = check_list[n].postal_code
                row.source_location_country = check_list[n].country
                row.source_location_province = check_list[n].province
                row.source_location_city = check_list[n].city
                row.source_location_district = check_list[n].district
                row.source_location_description = check_list[n].description
                row.source_location_contact_id=check_list[n].contact__id
                row.source_location_contact=check_list[n].contact__name
                row.source_location_contact_phone=check_list[n].contact__phone
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的提货地点:' + row.source_location_name
        }
    } else {
        throw '提货地点为空'
    }

    if(row.order_type.indexOf("国内")>=0){
        //成本中心、eflow号
        var allCtMap = common.hashMap();//成本中心map
        //查询枚举进行赋值成本中心map
        var  checkList =$.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                            .eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
        checkList.forEach(function(ck){
                allCtMap.put(ck.sou1,ck.des)
        })
        var costCenTer = allCtMap.get(row.cost_center);
        if(common.isNullOrEmpty(costCenTer)){
            throw '参数配置基础数据中, 暂无该['+row.cost_center+']成本中心, 请维护基础！'
        }
        row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性
    }else if(row.order_type.indexOf("国际")>=0){
        //成本中心、eflow号
        var allCtMap = common.hashMap();//成本中心map
        var bmMap = common.hashMap();//成本中心map
        var dtMap = common.hashMap();//默认成本中心
        //查询枚举进行赋值成本中心map
        var  checkList =$.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
            checkList.forEach(function(ck){
                allCtMap.put(ck.sou1,ck.des)
            })
            //查询预算号信息
            var budgetNumber= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
            budgetNumber.forEach(function(bm){
                if(bm.sou1!=null) {
                    bmMap.put(bm.sou1+bm.sou3,bm.des);
                }else{
                    bmMap.put(bm.sou3,bm.des);
                }
            })


            //查询默认成本中心
            var dtCenter= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                                .eq("query_type", "DEFAULT_COST_CENTER").findAll();
            dtCenter.forEach(function(dt){
                dtMap.put(dt.sou1,dt.des);
            })
        common.create_import_center_or_budget($, row, checkList, allCtMap, bmMap, dtMap);

    }


    //承运商
    if (!common.isNullOrEmpty(row.carrier)) {
        var check_list = common.arrayList();
        if (!check_map[row.carrier]) {
            //没有此类数据
            check_map[row.carrier] = $.queryService.select("md_carrier_query").eq("name", row.carrier).findAll();
        }
        check_list = check_map[row.carrier];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == row.carrier) {
                row.carrier_id = check_list[n].id
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的承运商:' + row.carrier
        }
    }

    //产品供应商
    if (!common.isNullOrEmpty(row.supplier_name)) {
        var check_list = common.arrayList();
        if (!check_map[row.supplier_name]) {
            //没有此类数据
            check_map[row.supplier_name] = $.queryService.select("md_supplier_query").eq("name", row.supplier_name).findAll();
        }
        check_list = check_map[row.supplier_name];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].name == row.supplier_name) {
                row.supplier_name = check_list[n].name
                row.supplier_id = check_list[n].id
                row.supplier_full_name = check_list[n].full_name
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '填写了无效的产品供应商:' + row.supplier_name
        }
    }
}


//生成生成预算号和
common.create_import_center_or_budget=function($, row, checkList, allCtMap, bmMap, dtMap){
        //COPQ有默认值,不可能为空:1代表是;0代表否
        if(row.is_cq_pq == "1"){
            //===判断成本中心是否为空，如果为空则取默认值
            if(common.isNullOrEmpty(row.cost_center)){
                //效验固定S0928是否维护基础数据
                 common.center_base_check($, checkList, dtMap.get("COPQ"));
                row.cost_center=dtMap.get("COPQ");//默认成本中心
            }else{
              //成本中心效验
               common.center_base_check($, checkList, row.cost_center);
            }
            row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性
            //=======国内支架、国际支架: 账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
            if(!common.isNullOrEmpty(row.clearing_company) && !common.isNullOrEmpty(row.project_code)){
                row.budget_number=row.clearing_company+"_COPQ_"+row.project_code+bmMap.get(row.cost_center);
            }

        }else{
            //COPQ为否的时候逻辑
            if(row.business_type=="售后业务"){
                if(common.isNullOrEmpty(row.cost_center)){
                    //效验固定S0917是否维护基础数据
                   common.center_base_check($, checkList, dtMap.get(row.business_type));
                    row.cost_center= dtMap.get(row.business_type);//默认成本中心

                }else{
                    //成本中心效验
                    common.center_base_check($, checkList, row.cost_center);
                }
                row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性

                 //=======预算号:账套_GCS(TRACKER)_W
                 if(!common.isNullOrEmpty(row.clearing_company)){
                    row.budget_number=row.clearing_company+bmMap.get(row.business_type+row.cost_center);//获取配载默认预算号
                 }

            }else if(row.business_type.indexOf("调拨业务")>=0 || row.business_type=="委外加工"){
                if(common.isNullOrEmpty(row.cost_center)){
                    //效验固定S0917是否维护基础数据
                    common.center_base_check($, checkList, dtMap.get(row.business_type));
                    row.cost_center=dtMap.get(row.business_type);//默认成本中心
                }else{
                    //成本中心效验
                    common.center_base_check($, checkList, row.cost_center);
                 }

                row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性
                //=======预算号:账套_TWGM_B999_OH
                if(!common.isNullOrEmpty(row.clearing_company)){
                    row.budget_number=row.clearing_company+bmMap.get(row.business_type+row.cost_center)
                }

            }else if(row.business_type.indexOf("杂项")>=0){
                 //成本中心效验
                  //common.center_base_check($, checkList, row.cost_center);
                 // row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性

            }else if(row.business_type=="销售业务" || row.business_type=="增补业务" || row.business_type=="备货业务" || row.business_type=="退货业务"){

                 if(common.isNullOrEmpty(row.cost_center)){
                    //效验固定S0928是否维护基础数据
                    common.center_base_check($, checkList, dtMap.get(row.business_type));
                    row.cost_center=dtMap.get(row.business_type);//默认成本中心
                }else{
                  //成本中心效验
                   common.center_base_check($, checkList, row.cost_center);

                }
                row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性
                //=======国内支架、国际支架: 账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
                if(!common.isNullOrEmpty(row.clearing_company) && !common.isNullOrEmpty(row.project_code)){
                    row.budget_number=row.clearing_company+"_"+row.project_code+bmMap.get(row.cost_center);
                }

              //===结束
            }
        }
}




/**
* 国际支架运输订单导入
* 描述: 1、国际支架运输订单导入, 导入是多少数据就生成多少条运输订单
* @param $
* @auth hss 20250421
*/
actions.tm_tbu_oversea_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际支架运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var check_map=common.hashMap()
    var insertList = common.arrayList()
    //对数据进行循环操作
    var insertList = common.arrayList();//插入数据
     for (var i = 0; i < rows.length; i++) {
        var map = common.hashMap();
        var number = i+2;
        var row=rows[i].header //头数据

        //共同校验
        common.tm_common_check_or_import($, row, check_map)

        if (row.order_type.indexOf("国际")>=0) {
            //如果等于杂项业务，则需要成本工作
            if(row.business_type.indexOf("杂项")>=0){
                if (common.isNullOrEmpty(row.budget_number) || common.isNullOrEmpty(row.cost_center)) {
                    throw '业务类型为杂项，成本中心和预算号不能为空'
                }
            }
            //报价方式
            if (!common.isNullOrEmpty(row.quotation_form)) {
                if (row.quotation_form == '物流招标' || row.quotation_form == '物流询价' || row.quotation_form == '船约'
                    || row.quotation_form == '物流竞价' || row.quotation_form == '商务谈判'
                ) {
                    if(row.quotation_form == '物流招标'){
                         row.quotation_form="1"
                    }else if(row.quotation_form == '物流询价'){
                         row.quotation_form="2"
                    }else if(row.quotation_form == '船约'){
                         row.quotation_form="3"
                    }else if(row.quotation_form == '物流竞价'){
                         row.quotation_form="6"
                    }else if(row.quotation_form == '商务谈判'){
                         row.quotation_form="7"
                    }
                } else {
                    throw '报价形式错误:'+row.quotation_form;
                }
            }

            //收货地点
            if (!common.isNullOrEmpty(row.dest_location_name)) {
                var check_list = common.arrayList();
                if (!check_map[row.dest_location_name]) {
                    //没有此类数据
                    check_map[row.dest_location_name] = $.queryService.select("md_location_with_contact_query").eq("name", row.dest_location_name).findAll();
                }
                check_list = check_map[row.dest_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == row.dest_location_name) {
                        row.dest_location_id = check_list[n].id
                        row.dest_location_postal = check_list[n].postal_code
                        row.dest_location_country = check_list[n].country
                        row.dest_location_province = check_list[n].province
                        row.dest_location_city = check_list[n].city
                        row.dest_location_district = check_list[n].district
                        row.dest_location_description = check_list[n].description
                        row.dest_location_contact_id=check_list[n].contact__id
                        row.dest_location_contact=check_list[n].contact__name
                        row.dest_location_contact_phone=check_list[n].contact__phone
                        check_flag = false;

                        break;
                    }
                }
                if (check_flag) {
                    throw '填写了无效的收货地点:' + row.dest_location_name
                }

            }
            //委托书号
            if (common.isNullOrEmpty(row.bl_no)) {
                throw '提单号为空'
            }
            //放货时间
            if (common.isNullOrEmpty(row.arrange_date)) {
                throw '要求放货日期不能为空'
            }
            //业务类型
            if (common.isNullOrEmpty(row.business_type)) {
                throw '业务类型为空'
            } else {
                var check_list = common.arrayList();
                if (!check_map.inland_business_type) {
                    //没有此类数据
                    check_map.inland_business_type = $.queryService.select("md_base_data").eq("query_type", "tm_inland_business_type").findAll();
                }
                check_list = check_map.inland_business_type;
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].sou1 == row.business_type) {
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '业务类型填写错误:' + row.business_type
                }
            }

            //车型
            if (common.isNullOrEmpty(row.equipment)) {
                throw '箱型为空'
            } else {
                //基础数据校验
                var check_list = common.arrayList();
                if (!check_map[row.equipment]) {
                    //没有此类数据
                    check_map[row.equipment] = $.queryService.select("md_equipment_box_query").eq("name", row.equipment).findAll();
                }
                check_list = check_map[row.equipment];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == row.equipment) {
                        row.equipment_id = check_list[n].id
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '填写了无效的箱型:' + row.equipment
                }
            }
            //运输方式
            if (!common.isNullOrEmpty(row.transport_mode)) {
                var check_list = common.arrayList();
                if (!check_map.transport_mode) {
                    //没有此类数据
                    check_map.transport_mode = $.queryService.select("choice").eq("category", "transport_mode").findAll();
                }
                check_list = check_map.transport_mode;
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].label == row.transport_mode) {
                        row.transport_mode=check_list[n].value
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '运输方式填写错误:' + row.transport_mode
                }
            } else {
                throw '运输方式为空'
            }

            //====起运港====
            if (!common.isNullOrEmpty(row.port_of_source_location_name)) {
                var check_list = common.arrayList();
                    //没有此类数据)
                if (!check_map[row.port_of_source_location_name]) {
                    //没有此类数据
                    check_map[row.port_of_source_location_name] = $.queryService.select("md_port_query").eq("name", row.port_of_source_location_name).findAll();
                }
                check_list = check_map[row.port_of_source_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == row.port_of_source_location_name) {
                        row.port_of_source_location_id = check_list[n].id
                        row.port_of_source_location_name = check_list[n].name
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '填写了无效的起运港:' + row.port_of_source_location_name
                }

            } else {
                throw '起运港为空'
            }

            //====目的港====
            if (!common.isNullOrEmpty(row.port_of_dest_location_name)) {
                var check_list = common.arrayList();
                if (!check_map[row.port_of_dest_location_name]) {
                    //没有此类数据
                    check_map[row.port_of_dest_location_name] = $.queryService.select("md_port_query").eq("name", row.port_of_dest_location_name).findAll();
                }
                check_list = check_map[row.port_of_dest_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == row.port_of_dest_location_name) {
                        row.port_of_dest_location_id = check_list[n].id
                        row.port_of_dest_location_name = check_list[n].name
                        row.route = check_list[n].route;//航线
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '填写了无效的目的港:' + row.port_of_dest_location_name
                }

            } else {
                throw '目的港为空'
            }
            //国内费率匹配
           // common.tm_inland_rate_mate($,row,check_map,false)

        } else {
             throw '非国际支架订单'
        }
        row.execute_bu = 'TBU'
        map.putAll(row)
        insertList.add(map)
     }

     $.queryService.batchInsert("tm_order_release",insertList);

      //按照提单号分组
      var bl_no_map = insertList.stream().collect(Collectors.groupingBy(function (row) {
        return row.bl_no
     }));
    bl_no_map.forEach(function (key, list) {
        var order_release_id_list = common.arrayList()
        list.forEach(function (item) {
            order_release_id_list.add(item.id)
        })
        var is_rate_bs_list = $.queryService.select("tm_order_release").eq("bl_no", key).notIn("id", order_release_id_list).findAll("is_rate_bs")
        if (is_rate_bs_list.length <= 0) {
            $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                .set("is_rate_bs", "1").update()
        } else {
            var flag = true
            is_rate_bs_list.forEach(function (rate_bs) {
                if (rate_bs.is_rate_bs == "1") {
                    flag = false
                }
            })
            if (flag) {
                $.queryService.createUpdate("tm_order_release").eq("id", list[0].id)
                    .set("is_rate_bs", "1").update()
            }
        }
    })
}
