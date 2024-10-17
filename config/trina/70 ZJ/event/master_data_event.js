function logmsg(msg){
    common.getLogger("********master_data_event.js********").info(msg)
}
//基础数据插入前
eventHandlers.tmsBaseModelInsertBefore = function ($, event) {
    var data = event.data.data.header;
    logmsg("=====tmsBaseModelInsertBefore===data==========" + data);
    var query_type = data.query_type;
    var sou1 = data.sou1;
    var sou2 = data.sou2;
    var sou3 = data.sou3;
    var des = data.des;
    var select = $.queryService.select("tms_base_model");
    logmsg("========select==========" + select);

    // 根据类型分别处理
    if (query_type == 'COST_CENTER_TO_CC_TYPE') {
      // 1、成本中心属性
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[成本中心代码]不能为空'
      }else {
        select.eq("sou1",sou1)
      }
      if (common.isNullOrEmpty(des)){
         throw '目标字段不能为空'
      }
    }else if (query_type == 'COST_TYPE_FOR_ZHIJIA') {
      // 2、费用类型
      // 2.1、费用类型不为空，且唯一
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[业务费用类型]不能为空'
      }else {
        select.eq("sou1",sou1)
      }
      if (common.isNullOrEmpty(sou2)){
            throw '源字段B不能为空'
      }
      // 2.2、税率非空时，数字校验；为空时默认9个点
      if (common.isNullOrEmpty(sou3)){
        data.sou3 = '0.09'
      }else {
        if (isNaN(sou3)) {
          throw '源字段C[税率]不能填写非数字'
        }
      }
      // 2.3、目标字段非空--不参与唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[ERP费用类型]不能为空'
      }
    }else if (query_type == 'COST_TYPE_TO_ERP_TYPE') {
      // 3、成本中心属性对应会计科目+费用类型
      // 3.1、ERP费用类型非空--参与唯一性校验
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[ERP费用类型]不能为空'
      }else {
        select.eq("sou1",sou1)
      }
      // 3.2、成本中心属性非空--参与唯一性校验
      if (common.isNullOrEmpty(sou2)){
        throw '源字段B[成本中心属性]不能为空'
      }else {
        select.eq("sou2",sou2)
      }
      // 3.3、会计科目非空--不参与唯一性校验
      if (common.isNullOrEmpty(sou3)){
        throw '源字段C[会计科目]不能为空'
      }
      // 3.4、ERP费用类别非空--不参与唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[ERP费用类别]不能为空'
      }
    }else if (query_type == 'BUSINESS_TYPE_TO_ERP_TYPE') {
      // 4、业务对应成本中心+预算号
      // 4.1、业务类型--参与唯一性校验
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[业务类型]不能为空'
      }else {
        var list=$.queryService.select("choice").eq("category","tms_business_type").eq("value",sou1).findAll()
        if (list.length<=0){
              throw '源字段A[业务类型]填写错误,请检查'
        }
        select.eq("sou1",sou1)
      }
      // 4.2、成本中心非空--不参与唯一性校验
      if (common.isNullOrEmpty(sou3)){
        throw '源字段C[成本中心]不能为空'
      }
      // 4.3、预算号非空--不参与唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[预算号]不能为空'
      }
    }else if (query_type == "expense_details") {
      // 5、单证关务审批费用基础数据
      // 5.1、费用类型非空--唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[费用类型]不能为空'
      }else {
        select.eq("des",des)
      }
      var list= $.queryService.select("tms_base_model").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1",des).findAll()
      if (list.length<=0){
            throw '目标字段[费用类型]填写错误,请检查'
      }
    }else if (query_type == "F_TERM_FIXED_COSTS") {
       //F条款固定费用
       if (common.isNullOrEmpty(sou1) || common.isNullOrEmpty(sou2) || common.isNullOrEmpty(des)){
           throw '源字段A、源字段B、目标字段都不能为空'
       }
       if (sou3!="按票" && sou3!='按柜'){
           throw '源字段C必须填写按票或者按柜'
       }
       var list= $.queryService.select("tms_base_model").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1",sou1).findAll()
       if (list.length<=0){
           throw '源字段A费用类型填写错误,请检查'
       }
       list=$.queryService.select("choice").eq("category","币种").eq("value",sou2).findAll()
       if (list.length<=0){
            throw '源字段B币种填写错误,请检查'
       }
       if(isNaN(des)){
            throw '目标字段必须为数字'
       }else if(des==0){
           throw '目标字段不能为0'
       }
       select.eq("query_type",query_type)
       select.eq("sou1",sou1)
    }else if (query_type == "BUSINESS_TYPE_TO_PROJECT_ERP_TYPE") {
       //需要自动生成预算号的业务类型
       if (common.isNullOrEmpty(des)){
           throw '目标字段不能为空'
       }else{
           var list=$.queryService.select("choice").eq("category","tms_business_type").eq("value",des).findAll()
           if (list.length<=0){
               throw '目标字段填写错误,请检查'
           }
       }
       select.eq("query_type",query_type)
       select.eq("des",des)
    }else if (query_type == "TBU_INLAND_EMAIL") {
       //国内支架公共邮箱
       if (common.isNullOrEmpty(des)){
           throw '目标字段不能为空'
       }
       select.eq("query_type",query_type)
       select.eq("des",des)
    }else if (query_type == "DEFAULT_COST_CENTER") {
       //默认成本中心
       if (common.isNullOrEmpty(des)){
           throw '目标字段不能为空'
       }else{
           var list= $.queryService.select("tms_base_model").eq("query_type","COST_CENTER_TO_CC_TYPE").eq("sou1",des).findAll()
           if (list.length<=0){
               throw '目标字段填写错误,请检查'
           }
       }
       select.eq("query_type",query_type)
       select.eq("des",des)
    }else if (query_type == "DEFAULT_CLEARING_COMPANY") {
       //默认结算公司
       if (common.isNullOrEmpty(des)){
           throw '目标字段不能为空'
       }else{
           var list= $.queryService.select("erp_id").eq("code",des).findAll()
           if (list.length<=0){
               throw '目标字段填写错误,请检查'
           }
       }
       select.eq("query_type",query_type)
       select.eq("des",des)
    }else {
      if (common.isNullOrEmpty(query_type)){
        // select.isNull("query_type")
        throw '对应类型不能为空'
      }else {
        select.eq("query_type",query_type)
      }
      if (common.isNullOrEmpty(sou1)){
        select.isNull("sou1")
      }else {
        select.eq("sou1",sou1)
      }
      if (common.isNullOrEmpty(sou2)){
        select.isNull("sou2")
      }else {
        select.eq("sou2",sou2)
      }
      if (common.isNullOrEmpty(sou3)){
        select.isNull("sou3")
      }else {
        select.eq("sou3",sou3)
      }
      if (common.isNullOrEmpty(des)){
        select.isNull("des")
      }else {
        select.eq("des",des)
      }
    }
    var list_check =select.eq("query_type",query_type).findAll();
    logmsg("========list_check==========" + list_check);
    if (list_check.size() > 0) {
      if (query_type == 'COST_CENTER_TO_CC_TYPE') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +']';
      }else if (query_type == 'COST_TYPE_FOR_ZHIJIA') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +']';
      }else if (query_type == 'COST_TYPE_TO_ERP_TYPE') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +'],源字段B=['+ sou2 +']';
      }else if (query_type == 'BUSINESS_TYPE_TO_ERP_TYPE' || query_type=='F_TERM_FIXED_COSTS') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +']';
      }else if (query_type == "expense_details" || query_type=='BUSINESS_TYPE_TO_PROJECT_ERP_TYPE') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],目标字段=['+ des +']';
      }else {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +'],源字段B=['+ sou2 +'],源字段C=['+ sou3 +'],目标字段=['+ des +']'
      }
    }
}
//基础数据更新
eventHandlers.tmsBaseModelUpdateBefore = function ($, event) {
    var data = event.data.data.header;
    logmsg("=====tmsBaseModelUpdateBefore===data==========" + data);
    var query_type = data.query_type;
    var sou1 = data.sou1;
    var sou2 = data.sou2;
    var sou3 = data.sou3;
    var des = data.des;
    var select = $.queryService.select("tms_base_model");

    // 根据类型分别处理
    if (query_type == 'COST_CENTER_TO_CC_TYPE') {
      // 1、成本中心属性
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[成本中心代码]不能为空'
      }else {
        select.eq("sou1",sou1)
      }
      if (common.isNullOrEmpty(des)){
            throw '目标字段不能为空'
      }
    }else if (query_type == 'COST_TYPE_FOR_ZHIJIA') {
      // 2、费用类型
      // 2.1、费用类型不为空，且唯一
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[业务费用类型]不能为空'
      }else {
        select.eq("sou1",sou1)
      }
      if (common.isNullOrEmpty(sou2)){
            throw '源字段B不能为空'
      }
      // 2.2、税率非空时，数字校验；为空时默认9个点
      if (common.isNullOrEmpty(sou3)){
        data.sou3 = '0.09'
      }else {
        if (isNaN(sou3)) {
          throw '源字段C[税率]不能填写非数字'
        }
      }
      // 2.3、目标字段非空--不参与唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[ERP费用类型]不能为空'
      }
    }else if (query_type == 'COST_TYPE_TO_ERP_TYPE') {
      // 3、成本中心属性对应会计科目+费用类型
      // 3.1、ERP费用类型非空--参与唯一性校验
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[ERP费用类型]不能为空'
      }else {
        select.eq("sou1",sou1)
      }
      // 3.2、成本中心属性非空--参与唯一性校验
      if (common.isNullOrEmpty(sou2)){
        throw '源字段B[成本中心属性]不能为空'
      }else {
        select.eq("sou2",sou2)
      }
      // 3.3、会计科目非空--不参与唯一性校验
      if (common.isNullOrEmpty(sou3)){
        throw '源字段C[会计科目]不能为空'
      }
      // 3.4、ERP费用类别非空--不参与唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[ERP费用类别]不能为空'
      }
    }else if (query_type == 'BUSINESS_TYPE_TO_ERP_TYPE') {
      // 4、业务对应成本中心+预算号
      // 4.业务类型--参与唯一性校验
      if (common.isNullOrEmpty(sou1)){
        throw '源字段A[业务类型]不能为空'
      }else {
         var list=$.queryService.select("choice").eq("category","tms_business_type").eq("value",sou1).findAll()
         if (list.length<=0){
              throw '源字段A[业务类型]填写错误,请检查'
         }
        select.eq("sou1",sou1)
      }
      // 4.2、成本中心非空--不参与唯一性校验
      if (common.isNullOrEmpty(sou3)){
        throw '源字段C[成本中心]不能为空'
      }
      // 4.3、预算号非空--不参与唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[预算号]不能为空'
      }
    }else if (query_type == "expense_details") {
      // 5、单证关务审批费用基础数据
      // 5.1、费用类型非空--唯一性校验
      if (common.isNullOrEmpty(des)){
        throw '目标字段[费用类型]不能为空'
      }else {
        select.eq("des",des)
      }
      var list= $.queryService.select("tms_base_model").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1",des).findAll()
      if (list.length<=0){
            throw '目标字段[费用类型]填写错误,请检查'
      }
    }else if (query_type == "F_TERM_FIXED_COSTS") {
        //F条款固定费用
        if (common.isNullOrEmpty(sou1) || common.isNullOrEmpty(sou2) || common.isNullOrEmpty(des)){
            throw '源字段A、源字段B、目标字段都不能为空'
        }
        if (sou3!="按票" && sou3!='按柜'){
            throw '源字段C必须填写按票或者按柜'
        }
        var list= $.queryService.select("tms_base_model").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1",sou1).findAll()
        if (list.length<=0){
            throw '源字段A费用类型填写错误,请检查'
        }
        list=$.queryService.select("choice").eq("category","币种").eq("value",sou2).findAll()
        if (list.length<=0){
            throw '源字段B币种填写错误,请检查'
        }
        if(isNaN(des)){
            throw '目标字段必须为数字'
        }else if(des==0){
            throw '目标字段不能为0'
        }
        select.eq("query_type",query_type)
        select.eq("sou1",sou1)
    }else if (query_type == "BUSINESS_TYPE_TO_PROJECT_ERP_TYPE") {
        //需要自动生成预算号的业务类型
        if (common.isNullOrEmpty(des)){
            throw '目标字段不能为空'
        }else{
            var list=$.queryService.select("choice").eq("category","tms_business_type").eq("value",des).findAll()
            if (list.length<=0){
                throw '目标字段填写错误,请检查'
            }
        }
        select.eq("query_type",query_type)
        select.eq("des",des)
    }else if (query_type == "TBU_INLAND_EMAIL") {
        //国内支架公共邮箱
        if (common.isNullOrEmpty(des)){
            throw '目标字段不能为空'
        }
        select.eq("query_type",query_type)
        select.eq("des",des)
    }else if (query_type == "DEFAULT_COST_CENTER") {
        //默认成本中心
        if (common.isNullOrEmpty(des)){
            throw '目标字段不能为空'
        }else{
            var list= $.queryService.select("tms_base_model").eq("query_type","COST_CENTER_TO_CC_TYPE").eq("sou1",des).findAll()
            if (list.length<=0){
                throw '目标字段填写错误,请检查'
            }
        }
        select.eq("query_type",query_type)
        select.eq("des",des)
    }else if (query_type == "DEFAULT_CLEARING_COMPANY") {
        //默认结算公司
        if (common.isNullOrEmpty(des)){
            throw '目标字段不能为空'
        }else{
            var list= $.queryService.select("erp_id").eq("code",des).findAll()
            if (list.length<=0){
                throw '目标字段填写错误,请检查'
            }
        }
        select.eq("query_type",query_type)
        select.eq("des",des)
    }else {
      // 其他基础数据
      if (common.isNullOrEmpty(query_type)){
        // select.isNull("query_type")
        throw '对应类型不能为空'
      }else {
        select.eq("query_type",query_type)
      }
      if (common.isNullOrEmpty(sou1)){
        select.isNull("sou1")
      }else {
        select.eq("sou1",sou1)
      }
      if (common.isNullOrEmpty(sou2)){
        select.isNull("sou2")
      }else {
        select.eq("sou2",sou2)
      }
      if (common.isNullOrEmpty(sou3)){
        select.isNull("sou3")
      }else {
        select.eq("sou3",sou3)
      }
      if (common.isNullOrEmpty(des)){
        select.isNull("des")
      }else {
        select.eq("des",des)
      }
    }
    var list_check =select.ne("id",data.id).eq("query_type",query_type).findAll();
    if (list_check.size() > 0) {
      if (query_type == 'COST_CENTER_TO_CC_TYPE') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +']';
      }else if (query_type == 'COST_TYPE_FOR_ZHIJIA') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +']';
      }else if (query_type == 'COST_TYPE_TO_ERP_TYPE') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +'],源字段B=['+ sou2 +']';
      }else if (query_type == 'BUSINESS_TYPE_TO_ERP_TYPE' || query_type=='F_TERM_FIXED_COSTS') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +']';
      }else if (query_type == "expense_details"  || query_type=='BUSINESS_TYPE_TO_PROJECT_ERP_TYPE') {
        throw '系统中已存在数据：对应类型=['+ query_type +'],目标字段=['+ des +']';
      }else {
        throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +'],源字段B=['+ sou2 +'],源字段C=['+ sou3 +'],目标字段=['+ des +']'
      }
    }
    // if (list_check.size() > 0) {
    //     throw '系统中已存在该数据,不能修改'
    // }

}
//交通港插入前
eventHandlers.tmsPortInsertBefore = function ($, event) {
    var data = event.data.data.header;
    logmsg("===tmsPortInsertBefore===data=====" +data)
    data.time_zone_gid="Asia/Shanghai";
    data.attribute5="交通港";
    data.location_gid="TRINA."+data.location_xid;
    if (common.isNullOrEmpty(data.location_xid)){
        throw '运输地点标识不能为空'
    }else if(common.isNullOrEmpty(data.location_name)){
        throw '运输地点名称不能为空'
    }else if(common.isNullOrEmpty(data.attribute7)){
        throw '港口国际代码不能为空'
    }else if(common.isNullOrEmpty(data.is_tbu) && common.isNullOrEmpty(data.is_zujian)){
        throw '是否支架地址和是否组件地址不能都为空'
    }
    var select=$.queryService.select("location").eq("location_xid",data.location_xid).findAll()
    logmsg("========select==========" + select)
    if(select.length>0){
        throw'系统中已存在：运输地点为['+data.location_xid+']';
    }
    if(_isNullOrEmpty(data.is_active)){
        throw'是否激活不能为空！！'
    }

}
//交通港插入后
eventHandlers.tmsPortInsertAfter = function ($, event) {
    var data = event.data.data.header;
    logmsg("===tmsPortInsertBefore===data=====" +data)
    var location_role_profile_sql = "INSERT INTO location_role_profile "
        +"(location_gid,"
        +" LOCATION_ROLE_GID,"
        +" DOMAIN_NAME,"
        +" INSERT_USER,"
        +" INSERT_DATE)"
        +" VALUES"
        +"('"+ "TRINA."+data.location_xid +"',"
        +" 'PORT',"
        +" 'TRINA',"
        +" 'TRINA.PC',"
        +" SYSDATE-1/3)"
    logmsg("location_role_profile_sql==========" + location_role_profile_sql);
    $.queryService.jdbcTemplate.update(location_role_profile_sql);
    var sql=" SELECT COUNT(1) LOC_CHECK FROM LOCATION_PROFILE_DETAIL WHERE LOCATION_PROFILE_GID = 'TRINA.始发港' AND LOCATION_GID = '"+data.location_gid+"'";
    logmsg("========始发港sql结果为==========" + sql)
    var list=$.jdbcTemplate.queryForList(sql);
    logmsg("==始发港查询到的结果为"+common.toJson(list))
    var loc_check=list[0].LOC_CHECK
    logmsg("==loc_check结果1为"+loc_check)
    if (loc_check==0){
        var insert_sql="INSERT INTO LOCATION_PROFILE_DETAIL (LOCATION_PROFILE_GID,LOCATION_GID,DOMAIN_NAME)VALUES('TRINA.始发港',"+"'"+data.location_gid+"'"+",'TRINA')";
        $.jdbcTemplate.update(insert_sql);
    }else{
        sql=" SELECT COUNT(1) LOC_CHECK FROM LOCATION_PROFILE_DETAIL WHERE LOCATION_PROFILE_GID = 'TRINA.目的港' AND LOCATION_GID = '"+data.location_gid+"'";
        logmsg("========目的港sql结果为==========" + sql)
        list=$.jdbcTemplate.queryForList(sql);
        logmsg("==目的港查询到的结果为"+common.toJson(list))
        loc_check=list[0].LOC_CHECK
        logmsg("==loc_check结果2为"+loc_check)
        if(loc_check==0){
            insert_sql="INSERT INTO LOCATION_PROFILE_DETAIL (LOCATION_PROFILE_GID,LOCATION_GID,DOMAIN_NAME)VALUES('TRINA.目的港',"+"'"+data.location_gid+"'"+",'TRINA')";
            $.jdbcTemplate.update(insert_sql);
        }
    }
}
//项目插入前校验
eventHandlers.tmsProjectInsertBefore = function ($, event) {
    var data = event.data.data.header;
    logmsg("===tmsProjectInsertBefore===data=====" +data)
    var select=$.queryService.select("project").eq("project_code",data.project_code).findAll()
    logmsg("========select==========" + select)
    if(select.length>0){
        throw'系统中已存在：项目编码为['+data.project_code+']';
    }
    if(_isNullOrEmpty(data.project_code)){
        throw'项目编码不能为空！！'
    }
    if(_isNullOrEmpty(data.description)){
        throw'项目说明不能为空！！'
    }if(_isNullOrEmpty(data.is_active)){
        throw'是否启用不能为空！！'
    }

}
//运输地点插入前
eventHandlers.tmsTransportationInsertBefore = function ($, event) {
    var data = event.data.data.header;
    logmsg("===tmsTransportationInsertBefore===data=====" + data)
    data.time_zone_gid = "Asia/Shanghai";
    data.location_gid = "TRINA." + data.location_xid;

    if(_isNullOrEmpty(data.is_active)){
        throw'是否激活不能为空！！'
    }
    if(_isNullOrEmpty(data.attribute5)){
        throw'地点类型不能为空!!'
    }
    var select=$.queryService.select("location").eq("location_xid",data.location_xid).findAll()
    logmsg("========select==========" + select)
    if(select.length>0){
        throw'系统中已存在:'+select[0].attribute5+'['+data.location_xid+']';
    }
}
//运输地点插入后
eventHandlers.tmsTransportationInsertAfter = function ($, event) {
    var data = event.data.data.header;
    var location_role_profile_sql = "INSERT INTO location_role_profile "
        +"(location_gid,"
        +" LOCATION_ROLE_GID,"
        +" DOMAIN_NAME,"
        +" INSERT_USER,"
        +" INSERT_DATE)"
        +" VALUES"
        +"('"+ "TRINA."+data.location_xid +"',"
        +" 'SHIPFROM/SHIPTO',"
        +" 'TRINA',"
        +" 'TRINA.PC',"
        +" SYSDATE-1/3)"
    logmsg("location_role_profile_sql==========" + location_role_profile_sql);
    $.queryService.jdbcTemplate.update(location_role_profile_sql);
    var list = common.arrayList();
    var map = common.hashMap();
    map.put("locationXid",data.location_xid)
    map.put("locationFullName",data.location_name)
    map.put("locationName",data.attribute1)
    map.put("isActive",data.is_active)
    map.put("description",data.description)
    map.put("city",data.city)
    map.put("province",data.province)
    map.put("country",data.country_code3_gid)
    map.put("contacts",data.attribute2)
    map.put("tel",data.attribute3)
    map.put("email",data.attribute4)
    map.put("type",data.attribute5)
    map.put("zone1",data.zone1)
    map.put("insertDate",common.formatDateTime(data.insert_date, 'yyyy-MM-dd HH:mm:ss'))
    map.put("insertUser",data.insert_user)
    map.put("portCode",data.attribute7)
    list.add(map)
    //调用新的srm接口
    logmsg("调用新的srm接口的list为"+common.toJson(list))
    try {
        common.location_to_srm_com($, list)
    } catch (e) {
        logmsg("====调用新的srm接口报错"+e)
    }

    var old_list=common.arrayList()
    var old_map_big=common.hashMap()
    var old_map=common.hashMap()
    old_map.put("address",data.description)
    old_map.put("is_active",data.is_active)
    old_map.put("location_xid",data.location_xid)
    old_map.put("location_type",data.attribute5)
    old_map.put("country",data.country_code3_gid)
    old_map.put("city",data.city)
    old_map_big.put("header",old_map)
    old_list.add(old_map_big)
    //调用旧的srm接口
    logmsg("调用旧的srm接口的list为"+common.toJson(old_list))
    try {
        common.location_to_srm_old($, old_list);
    } catch (e) {
        logmsg("====调用旧的srm接口报错"+e)
    }
}
//运输地点更新后
eventHandlers.tmsTransportationUpdateAfter = function ($, event) {
    var data = event.data.data.header;
    logmsg("===更新之后的数据为"+common.toJson(data))
    var list = common.arrayList();
    var map = common.hashMap();
    map.put("locationXid",data.location_xid)
    map.put("locationFullName",data.location_name)
    map.put("locationName",data.attribute1)
    map.put("isActive",data.is_active)
    map.put("description",data.description)
    map.put("city",data.city)
    map.put("province",data.province)
    map.put("country",data.country_code3_gid)
    map.put("contacts",data.attribute2)
    map.put("tel",data.attribute3)
    map.put("email",data.attribute4)
    map.put("type",data.attribute5)
    map.put("zone1",data.zone1)
    map.put("insertDate",common.formatDateTime(data.insert_date, 'yyyy-MM-dd HH:mm:ss'))
    map.put("insertUser",data.insert_user)
    map.put("portCode",data.attribute7)
    list.add(map)
    //调用新的srm接口
    logmsg("调用新的srm接口的list为"+common.toJson(list))
    try {
        common.location_to_srm_com($, list)
    } catch (e) {
        logmsg("====调用新的srm接口报错"+e)
    }

    var old_list=common.arrayList()
    var old_map_big=common.hashMap()
    var old_map=common.hashMap()
    old_map.put("address",data.description)
    old_map.put("is_active",data.is_active)
    old_map.put("location_xid",data.location_xid)
    old_map.put("location_type",data.attribute5)
    old_map.put("country",data.country_code3_gid)
    old_map.put("city",data.city)
    old_map_big.put("header",old_map)
    old_list.add(old_map_big)
    //调用旧的srm接口
    logmsg("调用旧的srm接口的list为"+common.toJson(old_list))
    try {
        common.location_to_srm_old($, old_list);
    } catch (e) {
        logmsg("====调用旧的srm接口报错"+e)
    }
}
